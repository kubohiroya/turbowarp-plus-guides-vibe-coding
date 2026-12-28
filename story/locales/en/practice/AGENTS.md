# Work rules for agents (disposable practice project)

This folder is a TurboWarp Plus Editor and sb3-toolchain v1 project folder. The [work rules of Project Folder Starter](https://github.com/kubohiroya/turbowarp-plus-project-folder-starter/blob/main/templates/en/AGENTS.md) are adapted here to safe local practice in this course. Listing an operation here doesn't replace a person's approval.

## What to work on
- `project.source.json`: blocks, variables and sprite settings.
- `assets/`: costumes, backdrops and sounds. A person adds and removes them in the Editor. Don't break the links between the JSON, the assets and `sb3-source.json`. Don't change embedded extensions.
- `AGENTS.md` and `CLAUDE.md`: work rules. Don't change them without permission.
- `dist/`: SB3s built for checking. Don't record them in Git.

## Rules to follow
1. Read the person's request, and check the disposable copy to work in, what may change, what must not change, and when it's done. Make only the changes needed.
2. Before writing to the project folder (including switching the working tree with Git), check that the person has saved in the Editor and stopped the project. If it's being edited, isn't saved, or there's no permission, don't rewrite anything. Don't read or send other folders, personal information, secrets, sign-in details or real projects.
3. After a change the person allowed, show the real differences. If there's a notice about external changes, check with the person, and follow the difference between loading in part and reloading the whole project. Don't discard unsaved contents or settle conflicts on your own.
4. Get approval before running a check command. If a network connection is needed, such as getting an npm package the first time, check separately, and don't run it without approval. Don't change permissions, dependencies or rules on your own.
5. Report separately the version and result of the checks you ran, the real differences, what was checked by running it, and what wasn't checked. Don't guess that something succeeded.
6. Use Git only in the dedicated copy you're allowed to use. The practice ZIPs with a history have a made-up local author set, and no remote. Before recording in Git, look at status and diff, and check for files that shouldn't be there. A commit, push, PR, merge, publishing or sending anything outside each needs a person's explicit approval. Don't force push, destroy history or change settings on your own.
7. If there are `.*.rollback-*` files, don't delete them without checking their contents with a person.

## Checks with a fixed version (run at the root of an allowed practice folder)

Node.js 24 or later. Get permission before you use the commands below. check looks at the structure. Checking how the project behaves in the Editor is separate.

```bash
npx --yes @kubohiroya/sb3-toolchain@0.35.3 check .
```

To rebuild the SB3, overwrite only practice output you're allowed to overwrite, and don't record it in Git or publish it.

```bash
npx --yes @kubohiroya/sb3-toolchain@0.35.3 build . --output dist/practice.sb3 --yes
```
