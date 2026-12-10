import { InventoryService } from './services/inventoryService';

async function test() {
    try {
        const products = await InventoryService.getProducts();
        console.log("Total Products:", products.length);
        if(products.length > 0) {
            console.log("Sample:", JSON.stringify(products[0], null, 2));
        }
    } catch (e) {
        console.error(e);
    }
}
test();
