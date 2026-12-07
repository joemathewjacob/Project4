# Faculty Curriculum Management System (DUMMY / DEMO)

A static website where a faculty member of VJCET shares teaching materials by
**Academic Year → Branch → Semester → Subject → Module**. Everything shown is placeholder text.

**Stack:** HTML5, CSS3, vanilla JavaScript, local JSON files. No build, no installs.

## Run locally
Browsers block JSON loading from `file://`, so serve over HTTP:
- VS Code: install **Live Server**, right-click `index.html` → *Open with Live Server*, or
- Terminal: `python3 -m http.server 8000` in this folder, then open http://localhost:8000

## Folder structure
```
index.html subjects.html subject.html archive.html profile.html
css/style.css   js/config.js   js/app.js   assets/
materials/academic-index.json
materials/<year>/<branch>/<semester>/<subject>/
    subject.json  materials.json  syllabus/  modules/module-01/ ...
    assignments/ lab-materials/ sample-programs/ question-papers/ references/ additional-resources/
```

## Customize faculty details
Edit `js/config.js`. Replace every `[Placeholder]`. Set optional fields to `""` or `[]` to hide them.
Change `currentAcademicYear` each year - older years automatically move to the Archive.

## Replace photo and logo
Put your files in `assets/` (e.g. `faculty-photo.jpg`, `college-logo.png`) and update the paths in `js/config.js`.

## Add content (no code changes needed)
1. **New academic year / branch / semester:** just use new values (e.g. `2027-2028`, `EEE`, `S6`) in the subject's folder path and in `academic-index.json`. Filters build themselves from that file.
2. **New subject:** create `materials/<year>/<branch>/<sem>/<subject-name>/`, add `subject.json` and `materials.json` (copy an existing one), then add an entry to `materials/academic-index.json` with a **unique `id`** and the folder `path`.
3. **New module:** create `modules/module-04/`, add `{ "id": "module-04", "name": "..." }` to `subject.json`.
4. **New material:** put the file in the folder, then add to `materials.json`:
```json
{ "title": "Module 2 Notes", "category": "modules", "module": "module-02",
  "type": "Lecture Notes", "file": "modules/module-02/notes.pdf", "description": "Short text" }
```
   Categories: `syllabus`, `modules`, `presentations`, `assignments`, `lab-materials`, `sample-programs`, `question-papers`, `references`, `additional-resources` (new names also work). `file` is relative to the subject folder.
5. **Remove / rename:** delete or rename the file and update its `materials.json` entry.

Previews work for PDF, images, txt, md, csv and source code (shown as text, never run). Other types download.

## Troubleshooting
- *"Could not load ... academic-index.json"* → serve over HTTP (see above).
- *Subject not appearing* → check it is listed in `academic-index.json` and the JSON has no trailing commas.
- *File missing* → check the `file` path matches the real filename and case.
- *Changes not showing* → hard refresh (Ctrl+Shift+R).

Only publish materials you are authorized to share; never include student data, passwords or confidential exam material.
