import { db } from './services/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { INITIAL_PRODUCTS, INITIAL_STAFF, INITIAL_CUSTOMERS } from './services/inventoryService';

async function resetDb() {
  console.log("Resetting DB...");
  
  await setDoc(doc(db, 'appData', 'envelope_flow_products_v17'), { value: INITIAL_PRODUCTS });
  await setDoc(doc(db, 'appData', 'envelope_flow_staff_v3'), { value: INITIAL_STAFF });
  await setDoc(doc(db, 'appData', 'envelope_flow_customers'), { value: INITIAL_CUSTOMERS });
  
  console.log("DB Reset complete.");
}

resetDb();
