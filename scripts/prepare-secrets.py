#!/usr/bin/env python3
"""Create first-deployment secrets without entering a password in chat or shell history."""
import getpass
import hashlib
import json
import os
import re
import secrets
import sys
import tempfile
from pathlib import Path

def read_email(prompt):
    address = input(prompt).strip().lower()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[a-z]{2,63}", address) or len(address) > 254:
        raise SystemExit("Invalid email.")
    return address

def main():
    if not sys.stdin.isatty():
        raise SystemExit("Run in your own interactive terminal, not an automated chat.")
    admin = read_email("Administrator email: ")
    sender = read_email("Verified sending email: ")
    password = getpass.getpass("Administrator password (12+ characters): ")
    if len(password) < 12 or len(password.encode()) > 256:
        raise SystemExit("Invalid password length.")
    if password != getpass.getpass("Repeat password: "):
        raise SystemExit("Passwords do not match.")
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=32768, r=8, p=3, dklen=32, maxmem=64*1024*1024)
    values = {"JWT_SECRET": secrets.token_hex(32), "ADMIN_EMAIL": admin,
              "ADMIN_PASSWORD_HASH": salt.hex()+":"+digest.hex(), "EMAIL_FROM": sender}
    del password
    directory = Path(tempfile.mkdtemp(prefix="cf-cloud-secrets-"))
    path = directory / "secrets.json"
    fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, "w") as stream:
        json.dump(values, stream)
    print("Private deployment input created:", path)
    print("Use only for initial deployment; do not commit, upload to chat, or regenerate for normal updates.")
    print("After verified deployment, remove the private temporary file yourself.")

if __name__ == "__main__":
    main()
