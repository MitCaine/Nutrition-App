const { applyIosBundleScriptWorkaround } = require("../plugins/with-ios-build-workarounds") as {
  applyIosBundleScriptWorkaround(contents: string): string;
};

// Fragments as they appear inside project.pbxproj shellScript strings.
const resolveScript =
  "\\\"$NODE_BINARY\\\" --print \\\"require('path').dirname(require.resolve('react-native/package.json')) + '/scripts/react-native-xcode.sh'\\\"";
const unsafe = `shellScript = "setup\\n\`${resolveScript}\`\\n\\n";`;
const sdk58Quoted = `shellScript = "setup\\n\\"\`${resolveScript}\`\\"\\n\\n";`;

test("rewrites the older unquoted bundle script so paths with spaces work", () => {
  const fixed = applyIosBundleScriptWorkaround(unsafe);
  expect(fixed).toContain("REACT_NATIVE_XCODE_SCRIPT=");
  expect(fixed).not.toContain(`\`${resolveScript}\`\\n\\n`);
  expect(applyIosBundleScriptWorkaround(fixed)).toBe(fixed);
});

test("leaves the Expo SDK 58 quoted bundle script unchanged", () => {
  expect(applyIosBundleScriptWorkaround(sdk58Quoted)).toBe(sdk58Quoted);
});

test("fails loudly on an unrecognised bundle script", () => {
  expect(() => applyIosBundleScriptWorkaround('shellScript = "other";')).toThrow(
    "Expected exactly one unsafe React Native bundle script, found 0.",
  );
});
