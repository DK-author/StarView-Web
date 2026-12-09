// Help (English): section tree and expanded articles. Part one.
export const EN = {
  intro: "A guide by section: pick an item on the left and the article opens on the right.",
  groups: [
    {
      id: "start",
      title: "Getting started",
      items: [
        {
          id: "start.open",
          title: "How to open a file",
          body: [
            "A file opens in three ways: the “Open .spm” button in the header, dragging a file anywhere onto the window, or from the library. Dropping several files at once opens the preview grid so you can pick the scan you need.",
            "The library is a server-side folder. Its icon sits in the header next to Help: saved materials live there, open without re-uploading and can be published for other users. “Add file” uploads .spm straight into the library, while “Local folder” opens the preview browser on your disk.",
            "The local folder shows thumbnails of every .spm in the directory, searches by name and sorts by size or date. Thumbnails are rendered by the server: the browser cannot read the Bruker format, so each file is parsed by the backend and returned as a reduced channel.",
            "Only the selected channel is sent to the scene; the rest load when you switch. That is why a large scan takes noticeably longer to open than switching channels of an already open file: the first request reads the header and the whole matrix.",
            "The limits are simple: the .spm extension is required, an empty file is rejected, and an oversized one is rejected too (the limit is set on the server, 512 MB by default). A corrupt file returns a parse error and never reaches the list.",
            "If opening fails, check the status bar at the bottom: it carries the server's error text. When the backend is not running, set the API address in Settings or with the ?api= query parameter.",
          ],
        },
        {
          id: "start.layout",
          title: "What the window contains",
          body: [
            "On the left is the Data panel: files of the current session, channels and palettes. The file list keeps thumbnails of opened scans, so switching between them never re-uploads anything.",
            "In the centre is the 3D/2D/Split scene. Above it sit the metrics: ISO parameters, Ra, Rq, ΔZ, scan size and pixel count. Clicking “Parameters” opens the inspector's Data tab and calculates whole-scan roughness when needed.",
            "On the right is the inspector with three tabs. View covers layers, relief, light, detail, scales and axes. Analysis holds the selection shape and processing. Data shows the ISO table and file information.",
            "The left rail holds the tools: cut, Ra/Rq, distance, mark and reset. The active tool is highlighted and a second click turns it off. Everything is also reachable from the command palette with Ctrl+K, searchable by action name.",
            "The header contains Open .spm, the account, the assignment button (only when you have assignments), the library, Help and Settings. The bottom status bar shows hints, measurement results and errors.",
            "Panels resize by dragging the dividers; a double click restores the default width. “Reset layout” in Settings does that for all panels at once. On narrow screens Data and Properties become two tabs under the scene.",
          ],
        },
        {
          id: "start.first",
          title: "First numbers in a minute",
          body: [
            "The short path: open a file → pick the Height channel → look at the relief in 3D → exaggerate Z if needed → draw a cut → take Ra/Rq over an area.",
            "Start with the metrics. Scan size and ΔZ immediately show that the file was read correctly: ΔZ must not be zero or absurdly large, and the size should match expectations (10×10 µm, for example).",
            "Level the plane before measuring roughness. A tilted stage adds a linear trend, so Ra starts describing the scan geometry rather than the sample; after levelling the values can drop several times over.",
            "For coursework a good order is: a cut across a characteristic step, the profile below it, then Ra/Rq over a uniform defect-free area. Compare only areas of the same size processed the same way.",
            "Watch the units. If the file has no pixel size, lengths are shown in pixels and a warning appears; such numbers cannot be compared with other files until the scale is known.",
            "Every processing step is undone with Ctrl+Z, and “Restore original” re-reads the file and drops the whole chain. Marks are stored in the library with the file, and the view layout is kept in browser settings.",
          ],
        },
      ],
    },
    {
      id: "data",
      title: "Data and channels",
      items: [
        {
          id: "data.channels",
          title: ".spm channels",
          body: [
            "Height is topography in nanometres. The relief, profile and roughness parameters are all built from it, and it is the right choice for teaching measurements.",
            "The other channels are different probe signals: Height Sensor, Peak Force Error, Adhesion, Deformation, Dissipation and the log of the modulus. Ra can be computed on them, but it describes signal statistics rather than surface geometry and must be interpreted differently.",
            "All channels are read from the same file, so switching never re-uploads. Overlay lets you keep geometry from Height while colouring it with another channel, which shows where, for example, adhesion follows the relief.",
            "Pixels equal to zero mean “no data”. They are excluded from the mean, from Ra/Rq and from the range, so gaps in a scan do not inflate roughness.",
            "If the channels differ in matrix size, the overlay is dropped with a warning; otherwise colour and height would refer to different pixels. File information lists the sizes.",
            "A channel's name inside the file may differ from the label in the app: the label is human-readable, while the original name appears in the folder preview and file information.",
          ],
        },
        {
          id: "data.palette",
          title: "Palettes and contrast",
          body: [
            "A palette changes colours only. Grey scales suit print and strict comparison, thermal scales (copper, afmhot) feel familiar for AFM, and spectral scales emphasise height differences most strongly.",
            "Range and contrast set the display window: the min and max sliders clip the tails of the distribution, while contrast and offset change gamma. Clipping helps small details appear but hides tall peaks.",
            "The histogram shows the height distribution and the boundary lines. Two humps often mean film and substrate, a long tail means outliers or contamination; it is a good place to pick the window by hand.",
            "“Auto” takes the 2–98 percentiles so single spikes no longer swallow the whole range and the image becomes readable. “Reset” restores the full range.",
            "Display never affects measurements: Ra, Rq, ΔZ and ISO parameters are computed from the channel values, not from screen pixels, so you can change palettes freely before measuring.",
            "The chosen palette is stored in browser settings and applied to new files as well as to thumbnails in the library and the file list.",
          ],
        },
        {
          id: "data.units",
          title: "Units and scale",
          body: [
            "The pixel size comes from the .spm header (nm/px). Distances, profiles, surface length and Sdr are converted into physical units — nanometres and micrometres — using it.",
            "Scan size and pixel count are shown in the metrics above the scene. Check them against expectations: if the scan is declared as 10×10 µm and the app shows something else, the file was probably recorded with a different scan field.",
            "Without a scale, lengths are shown in pixels, Sdr is not computed and the status bar warns you. Such results cannot be compared with other files.",
            "The 3D axes and the 2D scale bar use the same coefficient. With a wrong nm/px they are wrong too, so the size metric is the first thing to verify.",
            "Channel units appear in labels: nanometres for Height, millivolts, degrees or arbitrary units for signal channels. “Roughness” of a non-height channel is signal spread, not geometry.",
            "To compare several scans, bring them to the same area size and the same processing: scale, filters and area size influence Ra more than one might expect.",
          ],
        },
      ],
    },
    {
      id: "scene",
      title: "Scene",
      items: [
        {
          id: "scene.views",
          title: "3D, 2D and Split",
          body: [
            "The switch at the bottom left changes the mode: 3D is a lit relief with shadows, 2D is the height map with tools and a scale bar, and Split shows both with a draggable divider.",
            "Keys 1, 2 and 3 switch modes from the keyboard. The chosen mode is saved and restored the next time the app opens.",
            "Tools work in all three modes: cut and distance can be drawn on the 3D surface and on the map, and marks appear in both. Points and rectangles are most accurate on 2D, where there is no perspective distortion.",
            "In Split the divider can be dragged; a double click restores the default ratio. On narrow screens the panes stack vertically.",
            "When you switch modes, 3D keeps its camera angle and 2D keeps its zoom and position. “Reset view” (R) restores the starting angle, and “Reset 2D zoom” (0) restores the map zoom.",
            "A screenshot follows the current mode: 2D saves the map, Split saves the scene and the map side by side, and 3D saves the relief with axes only.",
          ],
        },
        {
          id: "scene.camera",
          title: "Camera and flight",
          body: [
            "Left drag orbits, the wheel zooms and right drag pans. Press R to return to the starting view; the circular-arrow button does the same.",
            "F enables free flight: WASD moves, Q and E go down and up, and the mouse looks around. Tool hotkeys are disabled during flight so keystrokes do not switch modes while you move.",
            "A double click on the 2D map clears the active tool, which is handy once a selection is finished and you want plain viewing back.",
            "The camera accounts for panel shape: a narrow vertical viewport has a smaller horizontal field of view, so the distance is chosen to keep the surface inside the frame. Resizing the panel recomputes the framing.",
            "Axes are drawn on a separate layer above the scene, so labels stay readable at any angle and are included in screenshots.",
            "If the scene looks empty after changing detail or channel, wait for the rebuild to finish: it runs on the main thread and takes a noticeable moment on large scans.",
          ],
        },
        {
          id: "scene.relief",
          title: "Relief, proportions and light",
          body: [
            "Z scale exaggerates the vertical range (0.2–4×). It changes the view only, never the numbers, which makes it a good way to emphasise fine steps.",
            "X·Y scale enlarges or shrinks the whole plan: the coefficient applies to both X and Y, so the scan keeps its proportions. Previously only one axis stretched and the surface was distorted; now marks and cuts stay on the same part of the relief.",
            "Detail sets the polygon count: 256 is fast, 1024 is precise. Decimation averages over blocks, so high-frequency noise does not turn into spikes while fine steps survive.",
            "“Reset proportions 1:1” returns Z and X·Y to unity. Do the same when a measured slope looks strange: an exaggerated Z often produces “mountains” where the surface is actually flat.",
            "Light is set by azimuth and elevation, and intensity controls the highlight contrast. Shadows emphasise fine relief and grain boundaries but slow rendering down; on a weak GPU turn them off.",
            "Light and proportions are saved in settings and applied to every new file, so the look does not need retuning.",
          ],
        },
        {
          id: "scene.axes",
          title: "Axes and ticks",
          body: [
            "Axes can be hidden, limited to the scan extent, or shown as full ticks with units and a scale bar. The mode is switched in the View inspector and by the button in the scene dock.",
            "Labels take the scale from the file. With a wrong nm/px they are wrong too, so verify the scan size metric before trusting the axes.",
            "The grid is a separate toggle. It helps judge flatness, tilt and scale but can clutter fine relief; it can be turned off without touching the axes.",
            "Axes and labels are drawn on a separate canvas above the scene: perspective does not distort them and they are included in screenshots.",
            "In 2D the scale bar appears automatically when the pixel size is known; without a scale it is not drawn, so no invented units are shown.",
            "The axes mode is stored in browser settings. The dock button cycles the three modes, which is handy for quickly removing labels before a presentation.",
          ],
        },
      ],
    },
    {
      id: "measure",
      title: "Measurements",
      items: [
        {
          id: "measure.cut",
          title: "Cut and profile",
          body: [
            "The Cut tool takes point A and point B on the map or on the surface. The line slices the relief, and clicking either side of it hides that half so the section is visible; at least one half always stays.",
            "A profile appears below the scene: distance in micrometres or nanometres, height difference and the profile's own Ra/Rq. It is computed on the server by bilinear sampling of the channel data, not from screen pixels, so palette and zoom do not affect it.",
            "“Reset cut” removes the line, the profile, the vertical wall and the hidden half. Rebuilding the surface (detail, channel or proportions) also resets the cut so a line never hangs around without its profile.",
            "The vertical wall along the line is built only while one half is hidden: it shows what the section looks like in the gap. Its colour comes from the palette, so it matches the relief.",
            "If the pixel size is unknown, length is shown in pixels; remember that such numbers cannot be converted to micrometres without a scale.",
            "Profiles pair well with Ra/Rq: the cut shows the shape of a step while area parameters give the numbers for a report. The view layout is preserved after a cut.",
          ],
        },
        {
          id: "measure.roughness",
          title: "Ra / Rq over an area",
          body: [
            "Ra is the mean absolute deviation from the mean line and Rq is the root mean square. Both exist in ISO 4287 for profiles and ISO 25178 for areas; the app computes them from the pixels inside the selection.",
            "The parameter table also lists Rz (mean of five ranges), Rt (total range), Rp and Rv (peak and valley), Rsk and Rku (skewness and kurtosis) and Sdr (surface area increase in percent).",
            "Selections can be rectangular or freehand. The calculation uses the original channel values inside the mask, excluding zeros as “no data”. A region under ten pixels returns an error: statistics on a handful of points are meaningless.",
            "The correct order is: level the plane → remove noise and smooth if needed → select a uniform defect-free area → read Ra/Rq. Values are comparable only with the same processing and the same area size.",
            "“Compute over the whole scan” uses the entire area and shows the result in the table and the metrics. It is useful for a quick look; for a report pick a representative region.",
            "Rectangle bounds are inclusive: a frame from x1 to x2 includes the last column and row, so a 5×5 area yields exactly 25 pixels. Redraw the selection to adjust the frame.",
          ],
        },
        {
          id: "measure.distance",
          title: "Distance and slope",
          body: [
            "Two points give the in-plane distance, the height difference, the slope in degrees and the length along the surface. Surface length is always larger than the flat distance because of the relief; on smooth areas they almost match.",
            "Slope is atan2(ΔZ, L) and helps assess steps, stage tilt and the Z scale. A slope above 45° usually means a scale or proportion error rather than real sample geometry.",
            "Points can be placed on the 2D map or the 3D surface: coordinates are converted to channel pixels and heights are sampled bilinearly, so the result does not depend on where exactly you clicked.",
            "Units are nanometres and micrometres when the scale is known, pixels otherwise. The status bar shows all four numbers at once: flat length, ΔZ, slope and surface length.",
            "The tool changes no data, so Ctrl+Z does not undo it. To clear the result, turn the tool off with a second click or press Esc, or start a new measurement.",
            "Points at the scan edge are clipped to the last pixel: length is never measured to a non-existent point. For careful work keep points inside the field.",
          ],
        },
        {
          id: "measure.marks",
          title: "Teacher marks",
          body: [
            "A mark is a point (click) or an area (drag) with a short title and an explanation, so a teacher can flag a defect, a grain or a good region right on the scan.",
            "On the 2D map a mark is a compact numbered badge; in 3D it is a small ring with a number above the relief, and an area is shown as a translucent frame. The badge is deliberately smaller than the area so it does not cover what it marks.",
            "Clicking a mark opens a card with its text, coordinates and author. A teacher in view mode can edit the title and text or delete the mark straight from the card, without opening the cabinet.",
            "Marks are stored in the library with the file and restored when it opens. They survive channel changes and processing; coordinates are tied to scan pixels.",
            "Students see marks but cannot create, edit or delete them: the tool button is hidden and the server checks the role as well.",
            "For areas the coordinates define the centre and size. When the X·Y scale changes the mark stays on the same part of the relief because the scene scales the whole plan.",
          ],
        },
      ],
    },
    {
      id: "process",
      title: "Processing",
      items: [
        {
          id: "process.plane",
          title: "Plane levelling",
          body: [
            "“Level plane” subtracts the tilt ax+by+c fitted by least squares over every point except zeros. It is the first thing to do before measuring roughness.",
            "Without levelling, Ra and Rq describe the stage tilt rather than the sample relief: on a badly tilted scan the values can grow several times over. The a and b coefficients are shown in the status bar after the operation.",
            "The step is undone with Ctrl+Z, and “Restore original” re-reads the file and drops the whole processing chain. The file on disk is untouched — filters live in the session only.",
            "Do not repeat levelling without need: after the first pass the residual tilt should be close to zero. If it is not, check for a large step that biases the fit.",
            "Levelling does not remove scan-line stripes or fix a “skeleton”; noise removal and smoothing do that. But levelling is what makes those filters meaningful.",
            "For coursework, record whether levelling was applied: two identical scans processed differently give different Ra, and that is not an instrument error.",
          ],
        },
        {
          id: "process.noise",
          title: "Noise and smoothing",
          body: [
            "“Remove noise” is a 3×3 median filter. It removes isolated spikes and dead pixels while preserving step edges better than a plain average.",
            "“Smooth” is a gentle 1-2-1 average along rows plus 3×3 over the area. It lowers high-frequency noise but also lowers Ra, so smoothed numbers cannot be compared with raw ones.",
            "Order matters: plane first, then noise, then smoothing. Steps can be undone and repeated within the session.",
            "Do not overdo filters: heavy smoothing turns the relief into plasticine, erases fine grains and understates roughness. For a report, apply the minimum processing needed.",
            "Each operation changes channel data in the current session; the file on disk is not affected. “Restore original” re-reads it and drops every filter at once.",
            "Compare Ra only with the same filter chain, otherwise the difference describes processing rather than the sample. The same rule applies to different channels of one file.",
          ],
        },
        {
          id: "process.surface",
          title: "Surface analysis",
          body: [
            "The Surface analysis window opens from the Surface button on the left rail or with Ctrl+Shift+S. It has five tabs: bearing curve, depth and width, spectrum, particles and quality. The server computes all numbers from the current channel.",
            "The bearing curve shows which share of the area lies above a plane z, and the depth at the 10–90 % levels. It shows how much of the surface is film and how much is pores.",
            "Depth and width takes the height histogram, smooths it and finds the two strongest peaks. Depth is the distance between peak centres; width is taken at the outer edges of the chosen peak fraction. Two humps usually mean two levels: film and substrate.",
            "Spectrum shows the power spectral density with the log–log slope and RMS. A straight line in log–log means roughness without distinct frequencies; a hump points to row noise or interference.",
            "Particles follows Bruker Particle Analysis: a threshold in percent of the range, a direction above or below it, count-based morphology, removal of small objects, and a table with area, diameter and height. Quality finds spikes and bad rows before measurements.",
            "The threshold and settings sit in one place, the control row under the tabs. Export CSV is in the window footer. The tabs only read channel data, so they need no Ctrl+Z step.",
          ],
        },
        {
          id: "process.standards",
          title: "ISO 4287 and 25178",
          body: [
            "ISO 4287 covers profile parameters (a line, a section), while ISO 25178 covers areal parameters (the whole scan area). Ra and Rq exist in both but are computed from different data sets.",
            "A profile uses values along a line and an area uses the selection mask. Ra of a cut and Ra of an area on the same scan can therefore differ, which is normal when the regions differ.",
            "Rz under ISO 4287 is the mean of five ranges over five equal segments; Rt is the total range; Sdr is the ratio of surface area to projected area in percent. Sdr grows with roughness and slope.",
            "Correct comparison needs the same area, the same scale and the same processing. Values from different files are comparable only when all three match.",
            "Zeros are excluded, so areas with gaps can give biased statistics. Choose a region without holes and without edge scanning artefacts.",
            "“Restore original” drops processing but keeps marks and the view layout. Parameters must be recomputed afterwards; they are not stored with the file.",
          ],
        },
      ],
    },
    {
      id: "account",
      title: "Account and classes",
      items: [
        {
          id: "account.library",
          title: "Library and publishing",
          body: [
            "The library is server-side .spm storage. It opens from the folder icon in the header next to Help, which also holds “Add file” and the way to a local folder.",
            "“Add file” uploads one or several .spm directly into the library. The file is stored on the server with its channel, thumbnail and marks, so it later opens without re-uploading.",
            "A card shows the preview, scan size, file size, units and date. “Open” shows the file in the scene with its channel and marks; the bin deletes both the record and the file on disk, and always asks for confirmation.",
            "The eye button publishes a file, making it visible to other users in shared lists and by link. Pressing it again unpublishes the file while keeping it in the library.",
            "Search and sorting help when there are many files. Sorting by date puts recent uploads first; sorting by name suits series of scans.",
            "The cabinet's “Published files” tab collects only what you have published yourself. From there you can open a file or unpublish it without going through the library.",
          ],
        },
        {
          id: "account.classes",
          title: "Classes and groups",
          body: [
            "A teacher creates a class, receives a code and invites students with it. The code can be regenerated if it leaks, and the invitation can be given an expiry date.",
            "Roles are student, assistant, teacher and observer. The role decides access to class files, announcements and grades; a teacher can add other teachers.",
            "Groups inside a class target assignments at part of the cohort. Group members see the assignment, everyone else does not.",
            "Announcements reach the whole class, as do pinned materials. Files are added to a class from the teacher's personal library.",
            "The owner can archive a class, regenerate the code, add a teacher and delete the class. An archived class stays but no longer clutters the list.",
            "The change log records joins, files, assignments and grades. A site administrator sees the global account log on a separate cabinet tab.",
          ],
        },
        {
          id: "account.assignments",
          title: "Assignments and submissions",
          body: [
            "An assignment carries a title, description, deadline, rubric and library materials. A draft is visible only to the teacher; publishing notifies the class.",
            "A student submits a library file and a comment. After the deadline the assignment is highlighted as overdue, but submitting still works and the status records it.",
            "A teacher grades the work, can return it for revision and leave a comment. The grade and feedback appear in the student's assignment card.",
            "The “Assignment” button in the header appears only when you have an assignment and shows a counter. It opens the assignment list and the submission form.",
            "The class “Progress” tab gathers statuses and grades into a table; a teacher can export it as CSV for the gradebook.",
            "Every assignment and grading action lands in the class log, so the submission history can be reconstructed even after a grade changes.",
          ],
        },
      ],
    },
  ],
};
