import { nanoid } from "nanoid";

// simple import: map CSV column names to object fields as-is
function importRows(db, resource, rows) {
    const added = [];
    const errors = [];
    rows.forEach((row, idx) => {
        try {
            // sanitize keys: trim and use as-is
            const record = { id: nanoid(), createdAt: new Date().toISOString() };
            Object.keys(row).forEach((k) => {
                const cleanKey = k.trim();
                record[cleanKey] = row[k];
            });
            db.data[resource].push(record);
            added.push(record);
        } catch (err) {
            errors.push({ row: idx + 1, error: err.message });
        }
    });
    return { added, errors };
}

export { importRows };
