import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { db } from "./db.js";

// ── Helper: run a safe read-only query ───────────────────────────────────────
function safeQuery(sql, params = []) {
  const trimmed = sql.trim().toUpperCase();

  // Security: only allow SELECT statements
  if (!trimmed.startsWith("SELECT")) {
    throw new Error(
      "❌ Only SELECT queries are allowed. This server is read-only."
    );
  }

  // Security: block dangerous keywords
  const blocked = ["DROP", "DELETE", "INSERT", "UPDATE", "ALTER", "CREATE", "ATTACH"];
  for (const kw of blocked) {
    if (trimmed.includes(kw)) {
      throw new Error(`❌ Keyword '${kw}' is not allowed.`);
    }
  }

  // Safety: enforce row limit if not present
  const limitedSql = trimmed.includes("LIMIT")
    ? sql
    : sql + " LIMIT 100";

  const stmt = db.prepare(limitedSql);
  const result = stmt.getAsObject
    ? null // single row path
    : null;

  // Execute and return results as array of objects
  const rows = db.exec(limitedSql, params);
  if (rows.length === 0) return [];

  const { columns, values } = rows[0];
  return values.map((row) =>
    Object.fromEntries(columns.map((col, i) => [col, row[i]]))
  );
}

// ── Create MCP Server ─────────────────────────────────────────────────────────
const server = new McpServer({
  name: "db-explorer",
  version: "1.0.0",
});

// ── Tool 1: list_tables ───────────────────────────────────────────────────────
server.tool(
  "list_tables",
  "List all tables available in the database",
  {},
  async () => {
    try {
      const rows = safeQuery(
        "SELECT name, type FROM sqlite_master WHERE type='table' ORDER BY name"
      );
      const tableList = rows.map((r) => `• ${r.name}`).join("\n");
      return {
        content: [
          {
            type: "text",
            text: `📊 Tables in database (${rows.length} total):\n\n${tableList}`,
          },
        ],
      };
    } catch (err) {
      return { content: [{ type: "text", text: `Error: ${err.message}` }] };
    }
  }
);

// ── Tool 2: describe_table ────────────────────────────────────────────────────
server.tool(
  "describe_table",
  "Show the schema (columns, types, constraints) of a specific table",
  { table_name: z.string().describe("The name of the table to describe") },
  async ({ table_name }) => {
    try {
      // Validate table exists
      const exists = safeQuery(
        `SELECT name FROM sqlite_master WHERE type='table' AND name='${table_name}'`
      );
      if (exists.length === 0) {
        return {
          content: [{ type: "text", text: `❌ Table '${table_name}' not found.` }],
        };
      }

      const cols = db.exec(`PRAGMA table_info(${table_name})`);
      if (cols.length === 0) {
        return { content: [{ type: "text", text: "No columns found." }] };
      }

      const { columns, values } = cols[0];
      const rows = values.map((row) =>
        Object.fromEntries(columns.map((c, i) => [c, row[i]]))
      );

      const schema = rows
        .map((r) => {
          const pk = r.pk ? " 🔑 PRIMARY KEY" : "";
          const notNull = r.notnull ? " NOT NULL" : "";
          const def = r.dflt_value ? ` DEFAULT ${r.dflt_value}` : "";
          return `  ${r.name.padEnd(20)} ${r.type}${pk}${notNull}${def}`;
        })
        .join("\n");

      return {
        content: [
          {
            type: "text",
            text: `📋 Schema for table: ${table_name}\n\n${"─".repeat(50)}\n${schema}\n${"─".repeat(50)}\n\nTotal columns: ${rows.length}`,
          },
        ],
      };
    } catch (err) {
      return { content: [{ type: "text", text: `Error: ${err.message}` }] };
    }
  }
);

// ── Tool 3: run_query ─────────────────────────────────────────────────────────
server.tool(
  "run_query",
  "Run a read-only SELECT SQL query on the database (max 100 rows returned)",
  { query: z.string().describe("A valid SELECT SQL query") },
  async ({ query }) => {
    try {
      const rows = safeQuery(query);

      if (rows.length === 0) {
        return { content: [{ type: "text", text: "✅ Query ran successfully. No rows returned." }] };
      }

      // Format as a simple table
      const headers = Object.keys(rows[0]);
      const divider = headers.map((h) => "─".repeat(h.length + 2)).join("┼");
      const headerRow = headers.join(" │ ");
      const dataRows = rows
        .map((row) => headers.map((h) => String(row[h] ?? "NULL")).join(" │ "))
        .join("\n");

      return {
        content: [
          {
            type: "text",
            text: `✅ Query results (${rows.length} row${rows.length !== 1 ? "s" : ""}):\n\n${headerRow}\n${divider}\n${dataRows}`,
          },
        ],
      };
    } catch (err) {
      return { content: [{ type: "text", text: `❌ ${err.message}` }] };
    }
  }
);

// ── Tool 4: get_sample_data ───────────────────────────────────────────────────
server.tool(
  "get_sample_data",
  "Get a quick preview of the first 5 rows of any table",
  { table_name: z.string().describe("The name of the table to preview") },
  async ({ table_name }) => {
    try {
      // Validate table exists
      const exists = safeQuery(
        `SELECT name FROM sqlite_master WHERE type='table' AND name='${table_name}'`
      );
      if (exists.length === 0) {
        return {
          content: [{ type: "text", text: `❌ Table '${table_name}' not found.` }],
        };
      }

      const rows = safeQuery(`SELECT * FROM ${table_name} LIMIT 5`);

      if (rows.length === 0) {
        return { content: [{ type: "text", text: `Table '${table_name}' is empty.` }] };
      }

      const formatted = rows
        .map((row, i) => {
          const fields = Object.entries(row)
            .map(([k, v]) => `    ${k}: ${v}`)
            .join("\n");
          return `Row ${i + 1}:\n${fields}`;
        })
        .join("\n\n");

      return {
        content: [
          {
            type: "text",
            text: `👀 Sample data from '${table_name}' (${rows.length} rows):\n\n${formatted}`,
          },
        ],
      };
    } catch (err) {
      return { content: [{ type: "text", text: `Error: ${err.message}` }] };
    }
  }
);

// ── Start the server ──────────────────────────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
console.error("🚀 DB Explorer MCP Server running...");
