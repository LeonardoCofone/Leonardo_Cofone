# Leonardo Cofone

Source of my website: https://leonardocofone.github.io/Leonardo_Cofone/

I'm 17, from Trento, Italy, and I do research in deep learning, mostly optimization and the efficiency of deep models. The site has my papers, the places I've worked, my CV and a way to reach me.

## Links

- Email: leonardo.cofone5@gmail.com
- ORCID: https://orcid.org/0009-0003-3809-2211
- arXiv: https://arxiv.org/a/cofone_l_1
- Google Scholar: https://scholar.google.com/citations?user=P1e5Ix4AAAAJ
- GitHub: https://github.com/LeonardoCofone
- Kaggle: https://www.kaggle.com/zlatan599
- LinkedIn: https://www.linkedin.com/in/leonardo-cofone/
- X: https://x.com/leonardocofone5
- Instagram: https://www.instagram.com/leo.cofonee/

## How it's built

All the content is in `content.toml`. Running `python build.py` (Python 3.11+, no dependencies) turns it into `index.html`, `llms.txt` and `sitemap.xml`, so those three are never edited by hand.

The CV is separate: edit `cv/cv.html`, then run `cv/CREA_PDF.bat` (needs Google Chrome). It writes `Leonardo_Cofone_CV.pdf`, the public version without a phone number. If `cv/telefono.txt` exists, it also writes `cv/Leonardo_Cofone_CV_privato.pdf` with the number; both stay out of git.
