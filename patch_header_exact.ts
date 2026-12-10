import fs from 'fs';

function fixHeader(file) {
    let content = fs.readFileSync(file, 'utf8');
    content = content.replace(
        /\{step > WizardStep\.CATEGORY && \([\s\S]*?<button onClick=\{handleBack\}[\s\S]*?<\/button>\n                    \)\}/,
        `{step > WizardStep.QUANTITY && (
                        <button onClick={handleBack} className="p-3 bg-gray-200 rounded-full hover:bg-gray-300 transition-colors"><ChevronLeft size={32} className="text-gray-700"/></button>
                    )}`
    );
    content = content.replace(
        /\{step === WizardStep\.CATEGORY && \([\s\S]*?<button onClick=\{resetToStart\}[\s\S]*?<\/button>\n                    \)\}/,
        `{step === WizardStep.QUANTITY && (
                        <button onClick={resetToStart} className="p-3 bg-red-100 rounded-full hover:bg-red-200 text-red-600 transition-colors"><X size={32}/></button>
                    )}`
    );
    fs.writeFileSync(file, content);
}

fixHeader('components/PointOfSale.tsx');
fixHeader('components/FactoryOutbound.tsx');
console.log("Headers fixed.");
