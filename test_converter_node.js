const converter = require('./static/converter.js');
const assert = require('assert');

console.log('Testing ConverterEngine in Node.js...');

// Test 1: Elementor JSON -> Bricks JSON
const elemJson = [{
    elType: "widget",
    widgetType: "heading",
    settings: {
        title: "Styled Heading",
        background_color: "#ff0000",
        text_color: "#00ff00",
        font_size: { size: 24, unit: "px" }
    }
}];

const bricksResult = converter.parseElementorToBricks(elemJson);
assert(bricksResult.type === 'bricks', 'Type must be bricks');
assert(bricksResult.version === '2.0', 'Version must be 2.0');
const headingNode = bricksResult.nodes.find(n => n.name === 'heading');
assert(headingNode, 'Heading node should exist');
assert.strictEqual(headingNode.settings.text, "Styled Heading");
assert.strictEqual(headingNode.settings.background.color.hex, "#ff0000");
assert.strictEqual(headingNode.settings.typography.color.hex, "#00ff00");
assert.strictEqual(headingNode.settings.typography.fontSize, "24px");
console.log('✓ Test 1: Elementor JSON -> Bricks JSON PASSED');

// Test 2: Bricks JSON -> Elementor JSON
const bricksJson = {
    type: "bricks",
    version: "2.0",
    nodes: [
        {
            id: "brxe-test1",
            name: "heading",
            parent: 0,
            children: [],
            settings: { text: "Hello Bricks" }
        }
    ]
};
const elemResult = converter.parseBricksToElementor(bricksJson);
assert(Array.isArray(elemResult), 'Elementor result must be an array');
assert(elemResult.length > 0, 'Elementor result must not be empty');
assert.strictEqual(elemResult[0].settings.title, 'Hello Bricks');
console.log('✓ Test 2: Bricks JSON -> Elementor JSON PASSED');

// Test 3: Color parsing
assert.strictEqual(converter.parseColor('rgb(255, 0, 0)'), '#ff0000');
assert.strictEqual(converter.parseColor('rgba(255, 0, 0, 1)'), '#ff0000ff');
assert.strictEqual(converter.parseColor('rgba(255, 0, 0, 0)'), null);
assert.strictEqual(converter.parseColor('#123456'), '#123456');
console.log('✓ Test 3: parseColor PASSED');

// Test 4: Spacing object
const spacing = converter.getSpacingObject('10px', '0', null, '20px');
assert.deepStrictEqual(spacing, { top: '10px', left: '20px' });
console.log('✓ Test 4: getSpacingObject PASSED');

console.log('All core converter logic tests passed successfully!');
