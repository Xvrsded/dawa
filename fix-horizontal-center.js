const fs = require('fs');
const pageFile = 'src/app/cashier/POS/page.tsx';

if (fs.existsSync(pageFile)) {
    let code = fs.readFileSync(pageFile, 'utf8');

    // Pattern to remove: ${sidebarOpen ? "pl-60 lg:pl-72" : "pl-0 sm:pl-16 lg:pl-16"}
    // Some lines might have trailing spaces left over, so we catch those.
    code = code.replace(/\s*\$\{sidebarOpen \? "pl-60 lg:pl-72" : "pl-0 sm:pl-16 lg:pl-16"\}\s*/g, ' ');

    fs.writeFileSync(pageFile, code);
    console.log('Removed sidebar padding offset to center horizontally!');
}
