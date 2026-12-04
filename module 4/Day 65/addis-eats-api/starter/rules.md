# Addis Eats Authorization Rules Matrix (Day 62)

| # | Rule | Role? | Owner? | State? | Guard alone? |
|---|---|---|---|---|---|
| 1 | Staff may read any order | Yes | No | No | Yes |
| 2 | A customer reads their own order | Yes | Yes | No | Yes |
| 3 | A customer cancels their own order — only while PENDING | Yes | Yes | Yes | No |
| 4 | A courier updates status — only orders assigned to them | Yes | Yes | No | Yes |
| 5 | A courier may only move ON_THE_WAY -> DELIVERED | Yes | Yes | Yes | No |
| 6 | A restaurant edits dishes — only on its own menu | Yes | Yes | No | Yes |
