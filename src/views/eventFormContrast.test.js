const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

function luminance(hex) {
  const [red, green, blue] = hex.match(/../g).map((pair) => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

for (const form of ['create-event.html', 'edit-event.html']) {
  test(`R3: ${form} error text has at least 4.5:1 contrast`, () => {
    const html = readFileSync(path.join(__dirname, form), 'utf8');
    const errorStyle = html.match(/^\s*\.error\s*\{([^}]+)\}/m)?.[1];
    assert.ok(errorStyle, 'Expected an inline .error style');

    const textColor = errorStyle.match(/(?:^|;)\s*color:\s*#([\da-f]{6})\s*(?:;|$)/i)?.[1];
    const backgroundColor = errorStyle.match(/(?:^|;)\s*background:\s*#([\da-f]{6})\s*(?:;|$)/i)?.[1];
    assert.ok(textColor && backgroundColor, 'Expected explicit error text and background colors');

    const text = luminance(textColor);
    const background = luminance(backgroundColor);
    const ratio = (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05);
    assert.ok(ratio >= 4.5, `Error text contrast is ${ratio.toFixed(2)}:1, expected at least 4.5:1`);
  });
}
