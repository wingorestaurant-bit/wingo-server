# Sauce photos

Makes the pictures on the home page Sauce Wall (`public/images/sauces/*.webp`) from six photos of our own wings in `plates/`.
Each sauce's colour, shine and visible bits (chili, dill, pepper, sesame...) are set in `looks.py`.

To change or add a sauce (needs Python with numpy, scipy and pillow), run from this folder:

    python3 plates.py            # once: reads the photos
    # edit looks.py; for a new sauce also add it to sauces.json, in the same group as SAUCES in home.html
    python3 gen.py honey-dill    # one or more sauces, or no name for all 131 (about a minute)
    python3 emit.py              # writes looks.json: paste it into LOOKS in public/sauce-lab.js
    cp out/*.webp ../../public/images/sauces/

A sauce in `home.html` with no picture still works: it borrows the closest one by heat.
