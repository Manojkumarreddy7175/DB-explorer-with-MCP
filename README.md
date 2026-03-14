# DB Explorer MCP 🗄️

A **Model Context Protocol (MCP) server** that lets Claude explore and query a SQLite database using plain English.

## What It Does

Ask Claude things like:
- *"What tables are in the database?"*
- *"Show me the schema for the orders table"*
- *"Who are the top 3 customers by total spend?"*
- *"Show me all pending orders"*

Claude uses the MCP tools to query the live database and return real results.

## Tools Exposed

| Tool | Description |
|------|-------------|
| `list_tables` | Lists all tables in the DB |
| `describe_table` | Shows columns, types, constraints |
| `run_query` | Runs any SELECT query (max 100 rows) |
| `get_sample_data` | Previews first 5 rows of a table |

## Security

- ✅ **Read-only** — only SELECT queries allowed
- ✅ **Keyword blocking** — DROP, DELETE, INSERT, UPDATE, etc. are rejected
- ✅ **Row limit** — automatically caps at 100 rows

## Sample Database

Comes with a pre-seeded `sample.db` with three tables:
- `users` — 8 users across 6 countries
- `products` — 8 products across 4 categories  
- `orders` — 12 orders with statuses (delivered, shipped, pending, cancelled)

## Setup

```bash
npm install
```

### Add to Claude Desktop

In `%APPDATA%\Claude\claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "db-explorer": {
      "command": "node",
      "args": ["C:\\Projects\\db-explorer-mcp\\src\\index.js"]
    }
  }
}
```

Restart Claude Desktop — the DB Explorer tools will appear automatically.

## Example Prompts to Try

```
List all tables in the database

Describe the orders table

Show me all delivered orders with the customer name and product name

Which product category has the highest total revenue?

Show me sample data from the users table
```
