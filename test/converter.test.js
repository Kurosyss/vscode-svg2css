const assert = require('assert');
const { convertSvg, parseAndNormalizeSvg, optimizeSvg, toUrlEncodedDataUri } = require('../out/converter');

console.log('🧪 Running SVG2CSS Converter Test Suite...\n');

// Test 1: Standard SVG to Background CSS
{
  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#6366f1" d="M12 2L2 7l10 5 10-5-10-5z"/></svg>`;
  const res = convertSvg(rawSvg, 'background');

  assert.strictEqual(res.success, true, 'Test 1 failed: Should succeed');
  assert.ok(res.output.includes('background-image: url("data:image/svg+xml,'), 'Test 1 failed: Missing background-image');
  assert.ok(res.output.includes('%236366f1'), 'Test 1 failed: # not encoded to %23');
  console.log('✅ Test 1 Passed: Standard SVG to CSS background-image');
}

// Test 2: CSS Mask Output with currentColor
{
  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5z"/></svg>`;
  const res = convertSvg(rawSvg, 'mask');

  assert.strictEqual(res.success, true, 'Test 2 failed: Should succeed');
  assert.ok(res.output.includes('mask-image: url('), 'Test 2 failed: Missing mask-image');
  assert.ok(res.output.includes('background-color: currentColor;'), 'Test 2 failed: Missing currentColor');
  console.log('✅ Test 2 Passed: CSS mask-image with currentColor');
}

// Test 3: Tailwind CSS Class Output
{
  const rawSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#ff0000" d="M12 2L2 7l10 5 10-5-10-5z"/></svg>`;
  const res = convertSvg(rawSvg, 'tailwind');

  assert.strictEqual(res.success, true, 'Test 3 failed: Should succeed');
  assert.ok(res.output.startsWith('bg-[url('), 'Test 3 failed: Must start with bg-[url(');
  assert.ok(res.output.includes('bg-no-repeat bg-contain bg-center'), 'Test 3 failed: Missing utility suffixes');
  const bracketMatch = res.output.match(/bg-\[(.*?)\]/);
  assert.ok(bracketMatch && !bracketMatch[1].includes(' '), 'Test 3 check inside brackets: spaces should be underscores');
  console.log('✅ Test 3 Passed: Tailwind CSS arbitrary class formatting');
}

// Test 4: Optimization & Bloat Stripping (Figma / Inkscape / Comments)
{
  const bloatedSvg = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Created with Inkscape (http://www.inkscape.org/) -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 24 24" inkscape:version="1.2">
  <metadata><rdf:RDF>garbage</rdf:RDF></metadata>
  <path fill="#000" d="M0 0h24v24H0z"/>
</svg>`;
  const res = convertSvg(bloatedSvg, 'background');

  assert.strictEqual(res.success, true, 'Test 4 failed: Should succeed');
  assert.ok(!res.output.includes('xml version'), 'Test 4 failed: XML declaration not stripped');
  assert.ok(!res.output.includes('Inkscape'), 'Test 4 failed: Inkscape comment not stripped');
  assert.ok(!res.output.includes('metadata'), 'Test 4 failed: Metadata not stripped');
  assert.ok(res.savingsPercent > 0, 'Test 4 failed: Should report size savings');
  console.log(`✅ Test 4 Passed: Editor bloat stripped (${res.savingsPercent}% size reduction)`);
}

// Test 5: Auto-wrapping bare inner <path> element
{
  const barePath = `<path fill="#3b82f6" d="M12 2L2 7l10 5 10-5-10-5z"/>`;
  const res = convertSvg(barePath, 'background');

  assert.strictEqual(res.success, true, 'Test 5 failed: Should auto-wrap naked path');
  assert.ok(res.output.includes('%3Csvg'), 'Test 5 failed: Missing wrapped <svg>');
  console.log('✅ Test 5 Passed: Auto-wrapping bare <path> element');
}

// Test 6: Invalid / Empty input handling
{
  const res = convertSvg('not an svg at all', 'background');
  assert.strictEqual(res.success, false, 'Test 6 failed: Should fail on invalid input');
  assert.ok(res.error, 'Test 6 failed: Should have descriptive error');
  console.log('✅ Test 6 Passed: Graceful rejection of invalid non-SVG input');
}

console.log('\n🎉 ALL 6 CONVERTER TESTS PASSED WITH 100% SUCCESS!\n');
