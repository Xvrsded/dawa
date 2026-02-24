const fs = require('fs');

const pageFile = 'src/app/cashier/POS/page.tsx';
if (fs.existsSync(pageFile)) {
    let code = fs.readFileSync(pageFile, 'utf8');

    // Remove the previously injected pt-12 sm:pt-16 which pushed the modals down
    code = code.replace(/pt-12 sm:pt-16 /g, '');

    fs.writeFileSync(pageFile, code);
    console.log('Removed top padding override from POS modals');
}
