const fs = require('fs');
const posFile = 'src/app/cashier/POS/page.tsx';

let code = fs.readFileSync(posFile, 'utf8');

// Replace standard fixed inset-0 to include style={{ zIndex: 9999 }}
code = code.replace(/className=\{`fixed inset-0 bg-black\/50(.*?)`\}/g, (match, classes) => {
    return 'className={`fixed inset-0 bg-black/50' + classes + '`} style={{ zIndex: 9999 }}';
});

// For absolute inset-0 (Attendance gate)
code = code.replace(/className=\{`absolute inset-0 bg-black\/50(.*?)`\}/g, (match, classes) => {
    return 'className={`absolute inset-0 bg-black/50' + classes + '`} style={{ zIndex: 9999 }}';
});

// Since some elements might ALREADY have a style block, this will create duplicate style={} props 
// which React doesn't allow! 
// Let's clean up any double styles.
// e.g. <div className="..." style={{ zIndex: 9999 }} onClick={...} style={{...}}>
// We can manually find and merge them.
code = code.replace(/style=\{\{\s*zIndex: 9999\s*\}\}\s*(?:onClick=\{[^\}]*\})?\s*style=\{\{(.*?)\}\}/g, (match, innerStyle) => {
    // If it had onClick, we need to preserve it. The regex above matches onClick optionally but drops it.
    // Better way: just match style={{ zIndex: 9999 }} and remove it, then inject zIndex: 9999 into the existing style.
    return match; // Rollback, this regex is too brittle.
});

// Let's do it carefully.
let newCode = fs.readFileSync(posFile, 'utf8');
let modifications = 0;

// Find all `<div className={\`fixed inset-0 ...`
// and ensure zIndex: 9999 is applied to the element.
// We can inject `style={{ zIndex: 9999 }}` right after the className if there is NO existing style attribute in that tag.
// If there IS an existing style={{...}}, we inject `zIndex: 9999, ` inside it.

newCode = newCode.replace(/<div\s+className=\{`(?:fixed|absolute) inset-0 bg-black\/50 flex items-center justify-center z-\[400\] (.*?)`\}([^>]*?)>/g, (match, classes, remainder) => {
    if (remainder.includes('style={{')) {
        return match.replace('style={{', 'style={{ zIndex: 9999, ');
    } else {
        return `<div className={\`fixed inset-0 bg-black/50 flex items-center justify-center z-[400] ${classes}\`} style={{ zIndex: 9999 }}${remainder}>`;
    }
});

// Also fix: Attendance gate
newCode = newCode.replace(/<div\s+className=\{`absolute inset-0 bg-black\/50 z-\[400\] p-4 (.*?)`\}([^>]*?)>/g, (match, classes, remainder) => {
    if (remainder.includes('style={{')) {
        return match.replace('style={{', 'style={{ zIndex: 9999, ');
    } else {
        return `<div className={\`absolute inset-0 bg-black/50 z-[400] p-4 ${classes}\`} style={{ zIndex: 9999 }}${remainder}>`;
    }
});

fs.writeFileSync(posFile, newCode);
console.log('Injected zIndex: 9999 successfully');
