const fs = require('fs');

const pageFile = 'src/app/cashier/POS/page.tsx';
let lines = fs.readFileSync(pageFile, 'utf8').split('\n');

for (let i = 0; i < lines.length; i++) {
    // Remove the bad style={{ zIndex: 9999 }} from ANY line
    lines[i] = lines[i].replace(/ style=\{\{\s*zIndex:\s*9999\s*\}\}/g, '');
    lines[i] = lines[i].replace(/style=\{\{\s*zIndex:\s*9999,\s*/g, 'style={{');
}

// Now we re-inject zIndex: 9999 appropriately.
// We look for lines containing `className={\`fixed inset-0 bg-black/50` or `className={\`absolute inset-0 bg-black/50`
// Then we find the closing `>` of that div. Then we check if there is `style={{...}}` in between.
let inModalDiv = false;
let modalDivLines = [];

for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes('className={`fixed inset-0 bg-black/50') || lines[i].includes('className={`absolute inset-0 bg-black/50')) {
        let hasStyle = false;
        let styleLineIndex = -1;

        // Scan forward to find the end of the div tag `>`
        for (let j = i; j < lines.length; j++) {
            if (lines[j].includes('style={{')) {
                hasStyle = true;
                styleLineIndex = j;
            }

            // This is a naive check for the end of the opening tag.
            // A more robust check is whether the line ends with `>` but not `=>`.
            // Let's just look for `>` that closes the tag.
            let line = lines[j];

            // To be safe, if we find `style={{`, we inject it there.
            if (hasStyle) {
                lines[styleLineIndex] = lines[styleLineIndex].replace('style={{', 'style={{ zIndex: 9999, ');
                break;
            }

            // If we reach the end of the opening tag
            // We can detect this if line has `>` at the end of className or onClick...
            if (line.match(/className=.*>`$/) || line.trim() === '>' || line.match(/onClick=.*>$/)) {
                if (!hasStyle) {
                    // Inject style before the `>`
                    lines[j] = lines[j].replace(/>$/, ' style={{ zIndex: 9999 }}>');
                }
                break;
            }
            // Another case: `className={`...`} >`
            if (line.match(/`\}\s*>\s*$/)) {
                if (!hasStyle) {
                    lines[j] = lines[j].replace(/>$/, ' style={{ zIndex: 9999 }}>');
                }
                break;
            }
        }
    }
}

fs.writeFileSync(pageFile, lines.join('\n'));
console.log('Fixed double style prop safely');
