#!/usr/bin/env python3
"""Snake Online 终端完整版入口。

运行：
    python3 snake-cli.py
    python3 snake-cli.py --guest
    python3 snake-cli.py --token <网页版 token>
    python3 snake-cli.py --solo hard
    python3 snake-cli.py --campaign
    python3 snake-cli.py --self-test
"""
from snake_cli_app import main

if __name__ == "__main__":
    raise SystemExit(main())
