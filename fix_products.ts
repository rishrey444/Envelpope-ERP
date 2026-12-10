import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, deleteDoc, doc } from 'firebase/firestore';
import fs from 'fs';

const config = JSON.parse(fs.readFileSync('firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function fix() {
    const querySnapshot = await getDocs(collection(db, "appData/envelope_flow_sales/PRODUCTS"));
    let count = 0;
    for (const d of querySnapshot.docs) {
        const data = d.data();
        if (data.name && data.name.includes('27kg (70 GSM) White Envelope') && !data.name.includes('Hindusthan')) {
            console.log("Deleting:", data.name);
            await deleteDoc(d.ref);
            count++;
        }
    }
    console.log("Deleted", count, "old products.");
}

fix().catch(console.error);
