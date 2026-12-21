"""Preview a local container deployment. Pass --apply to execute it."""

import argparse
from pathlib import Path
import shlex
import subprocess

ROOT = Path(__file__).resolve().parents[1]
IMAGE = "leave-demo:local"


def deploy(apply=False):
    commands = [
        ["docker", "build", "--tag", IMAGE, "."],
        ["docker", "run", "--detach", "--rm", "--name", "leave-demo",
         "--publish", "127.0.0.1:8765:8765", IMAGE],
    ]
    for command in commands:
        print(shlex.join(command), flush=True)
        if apply:
            subprocess.run(command, cwd=ROOT, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true")
    deploy(parser.parse_args().apply)
