"""firestore.rules: აგენტები (agents, agentSales) — ტექსტის შემოწმება.

ქცევას ნამდვილ წესების ძრავაზე scripts/rules_emulator_test.mjs ამოწმებს; აქ ის
რჩება, რაც ემულატორის გარეშეც უნდა დაიჭიროს.
"""
import hashlib
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RULES = (ROOT / "firestore.rules").read_text(encoding="utf-8")

# ჯავშნის ბლოკი. თუ ბლოკს განზრახ ცვლი, ჯერ
# ემულატორის ტესტი გაუშვი, მერე განაახლე: 2026 წლის ოქტომბერ-დეკემბერში ამ
# ბლოკისა და საიტის აცდენამ ყველა ჯავშანი დააგდო.
# განახლდა გეგმით docs/superpowers/plans/2027-01-02-one-way-fee.md: დაემატა მხოლოდ
# oneWay და oneWayGel. ძველ ბლოკთან (88a2c57e…) ტოლობას tests/test_oneway_rules.py ამტკიცებს.
BOOKINGS_SHA256 = "588106e7eed26f2c17f728bd7897ebb0b1e4354c9953fa1ba09cfc011f001509"


def block(header):
    """ოთხი სიმბოლოთი დაწეული ბლოკი, პირველი სტრიქონიდან დამხურავ ფრჩხილამდე."""
    found = re.findall(r"^    " + re.escape(header) + r" \{.*?^    \}\n", RULES, re.S | re.M)
    if len(found) != 1:
        raise AssertionError(f"{header}: {len(found)} ბლოკი, უნდა იყოს 1")
    return found[0]


def function(name):
    found = re.findall(r"function " + name + r"\(\) \{.*?\}\n", RULES, re.S)
    if len(found) != 1:
        raise AssertionError(f"{name}(): {len(found)} განსაზღვრება, უნდა იყოს 1")
    return found[0]


class AgentsRulesTest(unittest.TestCase):
    def test_bookings_block_is_unchanged(self):
        digest = hashlib.sha256(block("match /bookings/{id}").encode("utf-8")).hexdigest()
        self.assertEqual(digest, BOOKINGS_SHA256)

    def test_agent_is_not_a_partner(self):
        text = function("agent") + function("agentProfile")
        text += block("match /agents/{uid}") + block("match /agentSales/{id}")
        self.assertNotIn("partner", text)
        self.assertIn("/documents/agents/$(request.auth.uid)", text)
        self.assertIn("active == true", function("agent"))

    def test_only_admins_write_profiles(self):
        writes = re.findall(r"allow [^:]*(?:write|create|update|delete)[^:]*: if ([^;]+);", block("match /agents/{uid}"))
        self.assertEqual(writes, ["admin()"])

    def test_only_admins_change_a_sale_afterwards(self):
        self.assertEqual(re.findall(r"allow ([^:]+):", block("match /agentSales/{id}")), ["create", "read", "update, delete"])
        self.assertIn("allow update, delete: if admin();", block("match /agentSales/{id}"))

    def test_agent_role_opens_nothing_but_a_sale(self):
        uses = [line.strip() for line in RULES.splitlines() if re.search(r"(?<!function )\bagent\(\)", line)]
        self.assertEqual(len(uses), 1, uses)
        self.assertTrue(uses[0].startswith("allow create: if agent()"))
        self.assertIn(uses[0], block("match /agentSales/{id}"))

    def test_a_sale_is_checked_against_the_profile_and_the_booking(self):
        create = re.findall(r"allow create: if ([^;]+);", block("match /agentSales/{id}"))
        self.assertEqual(len(create), 1)
        clauses = [re.sub(r"\s+", "", c) for c in create[0].split("&&")]
        sale = "request.resource.data"
        self.assertIn(f"saleShape({sale})", clauses)
        self.assertIn(f"saleAgent({sale},agentProfile())", clauses)
        self.assertIn(f"saleRates({sale},agentProfile())", clauses)
        self.assertIn(f"saleBooking({sale},getAfter(/databases/$(database)/documents/bookings/$(id)).data)", clauses)
        self.assertNotIn("||", create[0])

    def test_agent_functions_are_used_only_in_the_agent_blocks(self):
        rest = RULES
        for part in (function("agentProfile"), function("agent"),
                     block("match /agents/{uid}"), block("match /agentSales/{id}")):
            rest = rest.replace(part, "")
        self.assertNotRegex(rest, r"\bagent(?:Profile)?\(")


class AgentBatchEmulatorScriptTest(unittest.TestCase):
    """ემულატორი CI-ში არ არის; აქ მხოლოდ ის მოწმდება, რომ სკრიპტი ნამდვილ გვერდს იყენებს."""

    def test_the_script_sends_what_the_page_builds(self):
        source = (ROOT / "scripts" / "agent_batch_emulator_test.mjs").read_text(encoding="utf-8")
        self.assertIn("'agent.js'", source)
        self.assertRegex(source, r"return buildBatch\(")
        # ხელით აწყობილ ჯავშანს ან გაყიდვას ეს ველები დასჭირდებოდა
        self.assertNotRegex(source, r"\b(?:rentalGel|paymentStatus|agentName|stdGel)\s*:")

    def test_the_admin_script_runs_the_real_page(self):
        source = (ROOT / "scripts" / "agents_admin_emulator_test.mjs").read_text(encoding="utf-8")
        self.assertIn("'admin-agents.js'", source)
        self.assertIn("FH_AGENTS_ADMIN_API.createApp(", source)

    def test_the_developer_guide_mentions_every_suite(self):
        guide = (ROOT / "FIREBASE.md").read_text(encoding="utf-8")
        for name in ("rules_emulator_test.mjs", "agent_batch_emulator_test.mjs", "agents_admin_emulator_test.mjs"):
            self.assertIn(name, guide)

    def test_the_guide_gives_the_deploy_order(self):
        guide = (ROOT / "FIREBASE.md").read_text(encoding="utf-8")
        part = guide.split("**გამოქვეყნების რიგი:**", 1)[1].split("**შემოწმება", 1)[0]
        steps = re.findall(r"^(\d)\. (.+)$", part, re.M)
        self.assertEqual([n for n, _ in steps], list("12345"))
        for (_, text), word in zip(steps, ("Email/Password", "წეს", "check_live_booking_rules.py", "საიტ", "აგენტ")):
            self.assertIn(word, text)
        self.assertIn("კერძო", part)


if __name__ == "__main__":
    unittest.main()
