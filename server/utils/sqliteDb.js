const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { createClient } = require('@libsql/client');

let client = null;
let initPromise = null;

function resolveDatabaseConfig() {
    if (process.env.TURSO_DATABASE_URL) {
        return {
            mode: 'turso',
            url: process.env.TURSO_DATABASE_URL,
            authToken: process.env.TURSO_AUTH_TOKEN || undefined
        };
    }

    if (process.env.SQLITE_URL) {
        return {
            mode: 'custom-sqlite',
            url: process.env.SQLITE_URL
        };
    }

    const dbPath = process.env.VERCEL
        ? '/tmp/ai-interview.sqlite'
        : path.join(__dirname, '..', 'data', 'ai-interview.sqlite');

    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    return {
        mode: process.env.VERCEL ? 'vercel-tmp-sqlite' : 'local-sqlite',
        url: `file:${dbPath}`
    };
}

function getDbConfig() {
    return resolveDatabaseConfig();
}

function getClient() {
    if (!client) {
        const cfg = resolveDatabaseConfig();
        client = createClient({
            url: cfg.url,
            ...(cfg.authToken ? { authToken: cfg.authToken } : {})
        });
    }
    return client;
}

async function initDatabase() {
    if (!initPromise) {
        const db = getClient();
        initPromise = (async () => {
            await db.execute(`
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    email TEXT UNIQUE,
                    role TEXT DEFAULT 'user',
                    is_guest INTEGER DEFAULT 0,
                    created_at TEXT,
                    data TEXT NOT NULL
                )
            `);
            await db.execute(`
                CREATE TABLE IF NOT EXISTS resumes (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    uploaded_at TEXT,
                    data TEXT NOT NULL
                )
            `);
            await db.execute(`
                CREATE TABLE IF NOT EXISTS interview_records (
                    id TEXT PRIMARY KEY,
                    user_id TEXT,
                    overall_score REAL DEFAULT 0,
                    created_at TEXT,
                    data TEXT NOT NULL
                )
            `);
            await db.execute(`
                CREATE TABLE IF NOT EXISTS gd_sessions (
                    id TEXT PRIMARY KEY,
                    created_at TEXT,
                    data TEXT NOT NULL
                )
            `);
            await db.execute(`
                CREATE TABLE IF NOT EXISTS question_bank (
                    id TEXT PRIMARY KEY,
                    created_at TEXT,
                    data TEXT NOT NULL
                )
            `);
            await db.execute(`
                CREATE TABLE IF NOT EXISTS system_configs (
                    id TEXT PRIMARY KEY,
                    updated_at TEXT,
                    data TEXT NOT NULL
                )
            `);
            await db.execute(`CREATE INDEX IF NOT EXISTS idx_resumes_user_id ON resumes(user_id)`);
            await db.execute(`CREATE INDEX IF NOT EXISTS idx_interviews_user_id ON interview_records(user_id)`);
            await db.execute(`CREATE INDEX IF NOT EXISTS idx_interviews_created_at ON interview_records(created_at)`);
        })().catch((err) => {
            initPromise = null;
            throw err;
        });
    }
    await initPromise;
    return getClient();
}

function generateId() {
    return crypto.randomBytes(12).toString('hex');
}

function clone(value) {
    if (value === undefined || value === null) return value;
    return JSON.parse(JSON.stringify(value));
}

function toIsoString(val) {
    if (val instanceof Date) return val.toISOString();
    if (typeof val === 'number') return new Date(val).toISOString();
    if (typeof val === 'string' && val) return val;
    return new Date().toISOString();
}

function getNestedValue(obj, dotPath) {
    const parts = dotPath.split('.');
    let current = [obj];
    for (const part of parts) {
        const next = [];
        for (const item of current) {
            if (item === null || item === undefined) continue;
            if (Array.isArray(item)) {
                for (const elem of item) {
                    if (elem && typeof elem === 'object' && elem[part] !== undefined) {
                        next.push(elem[part]);
                    }
                }
            } else if (typeof item === 'object' && item[part] !== undefined) {
                next.push(item[part]);
            }
        }
        current = next;
    }
    return current;
}

function matchesCondition(actualValues, expected) {
    if (expected && typeof expected === 'object' && !Array.isArray(expected) && !(expected instanceof Date)) {
        if ('$ne' in expected) {
            const target = expected.$ne !== null && expected.$ne !== undefined ? String(expected.$ne) : expected.$ne;
            return actualValues.every((v) => {
                const norm = v !== null && v !== undefined ? String(v) : v;
                return norm !== target;
            });
        }
    }

    if (expected === null || expected === undefined) {
        return actualValues.length === 0 || actualValues.some((v) => v === null || v === undefined);
    }

    const expectedStr = String(expected);
    return actualValues.some((v) => {
        if (v === expected) return true;
        if (v !== null && v !== undefined && String(v) === expectedStr) return true;
        return false;
    });
}

function matchesFilter(doc, filter = {}) {
    if (!filter || typeof filter !== 'object') return true;
    for (const [key, expected] of Object.entries(filter)) {
        const actualValues = key.includes('.')
            ? getNestedValue(doc, key)
            : (doc[key] !== undefined ? [doc[key]] : []);
        if (!matchesCondition(actualValues, expected)) {
            return false;
        }
    }
    return true;
}

function applySelect(doc, selectSpec) {
    if (!selectSpec || !doc) return doc;
    const tokens = String(selectSpec).trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return doc;

    const excludeMode = tokens.every((t) => t.startsWith('-'));
    if (excludeMode) {
        const out = { ...doc };
        for (const t of tokens) {
            delete out[t.slice(1)];
        }
        return out;
    }

    const out = { _id: doc._id };
    for (const t of tokens) {
        if (!t.startsWith('-') && doc[t] !== undefined) {
            out[t] = doc[t];
        }
    }
    return out;
}

function applySort(docs, sortSpec) {
    if (!sortSpec || typeof sortSpec !== 'object') return docs;
    const entries = Object.entries(sortSpec);
    if (entries.length === 0) return docs;

    return [...docs].sort((a, b) => {
        for (const [field, dir] of entries) {
            const direction = Number(dir) >= 0 ? 1 : -1;
            const av = a[field];
            const bv = b[field];
            if (av === bv) continue;
            if (av === undefined || av === null) return 1 * direction;
            if (bv === undefined || bv === null) return -1 * direction;

            const ad = Date.parse(av);
            const bd = Date.parse(bv);
            if (!Number.isNaN(ad) && !Number.isNaN(bd) && typeof av === 'string' && typeof bv === 'string' && (av.includes('-') || av.includes('T'))) {
                return ad < bd ? -1 * direction : 1 * direction;
            }
            if (typeof av === 'number' && typeof bv === 'number') {
                return (av - bv) * direction;
            }
            return String(av).localeCompare(String(bv)) * direction;
        }
        return 0;
    });
}

const modelRegistry = new Map();

function createCollectionModel({ name, table, applyDefaults, columns = [], refs = {} }) {
    function buildDocData(raw = {}, existingId = null) {
        const merged = applyDefaults(clone(raw || {}));
        merged._id = existingId || merged._id || generateId();
        return merged;
    }

    async function persistDoc(docData, { isNew = false } = {}) {
        const db = await initDatabase();
        const colNames = ['id', ...columns.map((c) => c.sql), 'data'];
        const placeholders = colNames.map(() => '?').join(', ');
        const values = [
            String(docData._id),
            ...columns.map((c) => c.extract(docData)),
            JSON.stringify(docData)
        ];
        if (isNew) {
            await db.execute({
                sql: `INSERT INTO ${table} (${colNames.join(', ')}) VALUES (${placeholders})`,
                args: values
            });
            return;
        }
        const updateSet = colNames
            .filter((c) => c !== 'id')
            .map((c) => `${c} = excluded.${c}`)
            .join(', ');
        await db.execute({
            sql: `INSERT INTO ${table} (${colNames.join(', ')}) VALUES (${placeholders}) ON CONFLICT(id) DO UPDATE SET ${updateSet}`,
            args: values
        });
    }

    async function deleteById(id) {
        const db = await initDatabase();
        await db.execute({
            sql: `DELETE FROM ${table} WHERE id = ?`,
            args: [String(id)]
        });
    }

    function wrapInstance(docData, isNewDoc = false) {
        const instance = clone(docData);
        let needsInsert = isNewDoc;
        Object.defineProperties(instance, {
            save: {
                enumerable: false,
                configurable: true,
                value: async function save() {
                    const plain = clone(this);
                    const normalized = buildDocData(plain, plain._id);
                    await persistDoc(normalized, { isNew: needsInsert });
                    needsInsert = false;
                    Object.assign(this, normalized);
                    return this;
                }
            },
            deleteOne: {
                enumerable: false,
                configurable: true,
                value: async function deleteOne() {
                    await deleteById(this._id);
                    return { acknowledged: true, deletedCount: 1 };
                }
            },
            toObject: {
                enumerable: false,
                configurable: true,
                value: function toObject() {
                    return clone(this);
                }
            }
        });
        return instance;
    }

    async function fetchAllDocs() {
        const db = await initDatabase();
        const res = await db.execute(`SELECT data FROM ${table}`);
        return res.rows.map((row) => JSON.parse(String(row.data)));
    }

    async function fetchDocById(id) {
        if (!id) return null;
        const db = await initDatabase();
        const res = await db.execute({
            sql: `SELECT data FROM ${table} WHERE id = ? LIMIT 1`,
            args: [String(id)]
        });
        if (res.rows.length === 0) return null;
        return JSON.parse(String(res.rows[0].data));
    }

    class SqliteQuery {
        constructor({ mode, filter = {}, id = null }) {
            this._mode = mode; // 'many' | 'one' | 'byId'
            this._filter = filter;
            this._id = id;
            this._select = null;
            this._sort = null;
            this._limit = null;
            this._populates = [];
            this._lean = false;
        }

        select(spec) {
            this._select = spec;
            return this;
        }

        sort(spec) {
            this._sort = spec;
            return this;
        }

        limit(n) {
            this._limit = Number(n);
            return this;
        }

        populate(field, selectSpec) {
            this._populates.push({ field, selectSpec });
            return this;
        }

        lean() {
            this._lean = true;
            return this;
        }

        async _execute() {
            let docs = [];
            if (this._mode === 'byId') {
                const one = await fetchDocById(this._id);
                docs = one ? [one] : [];
            } else {
                const all = await fetchAllDocs();
                docs = all.filter((d) => matchesFilter(d, this._filter));
            }

            if (this._sort) {
                docs = applySort(docs, this._sort);
            }
            if (this._mode === 'many' && this._limit && this._limit > 0) {
                docs = docs.slice(0, this._limit);
            }

            for (const pop of this._populates) {
                const targetModelName = refs[pop.field];
                const targetModel = modelRegistry.get(targetModelName);
                if (!targetModel) continue;

                for (const doc of docs) {
                    const refId = doc[pop.field];
                    if (refId && typeof refId === 'string') {
                        const targetDoc = await targetModel.findById(refId).select(pop.selectSpec).lean();
                        doc[pop.field] = targetDoc || null;
                    } else if (!refId) {
                        doc[pop.field] = null;
                    }
                }
            }

            if (this._select) {
                docs = docs.map((d) => applySelect(d, this._select));
            }

            if (this._mode === 'one' || this._mode === 'byId') {
                const result = docs[0] || null;
                if (!result) return null;
                return this._lean ? clone(result) : wrapInstance(result);
            }

            return this._lean ? docs.map((d) => clone(d)) : docs.map((d) => wrapInstance(d));
        }

        then(resolve, reject) {
            return this._execute().then(resolve, reject);
        }

        catch(reject) {
            return this._execute().catch(reject);
        }
    }

    function Model(raw = {}) {
        const docData = buildDocData(raw);
        return wrapInstance(docData, true);
    }

    Model.find = (filter = {}) => new SqliteQuery({ mode: 'many', filter });
    Model.findOne = (filter = {}) => new SqliteQuery({ mode: 'one', filter });
    Model.findById = (id) => new SqliteQuery({ mode: 'byId', id });

    Model.create = async (raw = {}) => {
        const docData = buildDocData(raw);
        await persistDoc(docData, { isNew: true });
        return wrapInstance(docData, false);
    };

    Model.findByIdAndDelete = async (id) => {
        const existing = await fetchDocById(id);
        if (!existing) return null;
        await deleteById(id);
        return wrapInstance(existing);
    };

    Model.deleteMany = async (filter = {}) => {
        const all = await fetchAllDocs();
        const toDelete = all.filter((d) => matchesFilter(d, filter));
        for (const doc of toDelete) {
            await deleteById(doc._id);
        }
        return { acknowledged: true, deletedCount: toDelete.length };
    };

    Model.countDocuments = async (filter = {}) => {
        if (!filter || Object.keys(filter).length === 0) {
            const db = await initDatabase();
            const res = await db.execute(`SELECT COUNT(*) AS cnt FROM ${table}`);
            return Number(res.rows[0]?.cnt || 0);
        }
        const all = await fetchAllDocs();
        return all.filter((d) => matchesFilter(d, filter)).length;
    };

    modelRegistry.set(name, Model);
    return Model;
}

module.exports = {
    getClient,
    getDbConfig,
    initDatabase,
    createCollectionModel,
    toIsoString
};
