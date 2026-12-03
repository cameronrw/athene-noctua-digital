import stylelint from "stylelint";

const ruleName = "project/no-root-responsive-queries";
const messages = stylelint.utils.ruleMessages(ruleName, {
  rejected: (name) =>
    `Unexpected root-level @${name}; nest it inside the selector it configures.`,
});

const rule = (primary) => (root, result) => {
  const validOptions = stylelint.utils.validateOptions(result, ruleName, {
    actual: primary,
    possible: [true],
  });

  if (!validOptions) return;

  root.walkAtRules((atRule) => {
    if (!["media", "container"].includes(atRule.name.toLowerCase())) return;

    let ancestor = atRule.parent;
    while (ancestor && ancestor.type !== "root") {
      if (ancestor.type === "rule") return;
      ancestor = ancestor.parent;
    }

    stylelint.utils.report({
      message: messages.rejected(atRule.name),
      node: atRule,
      result,
      ruleName,
    });
  });
};

rule.ruleName = ruleName;
rule.messages = messages;

export default stylelint.createPlugin(ruleName, rule);
