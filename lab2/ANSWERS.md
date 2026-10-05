**Prediction 5a.** Run `ls -a`. What new, hidden item appeared? Then run `git status`.
--> The new hidden item that appeared is .git folder.


**Prediction 5b.** Open the folder in VS Code (`code .`), delete everything in `README.md`, type nonsense, and save. Now run:

```bash
git restore README.md
```

What is in the file now? What does this tell you about committed work?
-->We have "Practising Git for the DAUST Web Development course." . It tells me that comitted work can be restored.

**Question 5.** In your own words, why does Git have a staging area instead of committing every changed file automatically? (Hint: you changed three files, but only two of them belong to the feature you just finished.)
-->Git have staging area because it allows us to choose which change we want to include in next commit.

**Prediction 8.** Run `git log --oneline` locally. Is the new commit there?
-->yes

**Prediction 9.** Run `git switch main` and look at `README.md` (`cat README.md`). Is the contact line there? Then run `git switch add-contact` and look again.
-->No it is no.

**Question 10.** How could two team members avoid most conflicts? Give two habits.
-->

`git log --oneline --graph` output from Part 10 (in `git-practice`)
-->
* 0da963f (HEAD -> main, origin/main, origin/HEAD) Update README.md 
* 54d528b Ignore system files, dependencies, and temporary files 
* 35578d7 Describe the purpose of the repository 
* a2942db Add README