# Prepare the Way

Catholic commentary on the readings of the **Second Sunday of Advent, Year B** (Sunday 6 December 2026), verse by verse, from Irenaeus of Lyons (c. 180) to Pope Francis (2023).

**Live site:** https://krystion.github.io/prepare-the-way/

| Reading | Lectionary | Douay-Rheims |
|---|---|---|
| First reading | Isaiah 40:1-5, 9-11 | Isaias 40 |
| Responsorial psalm | Psalm 85:9-14 | Psalm 84 |
| Second reading | 2 Peter 3:8-14 | 2 Peter 3 |
| Gospel | Mark 1:1-8 | Mark 1 |

## What is in it

- **98 entries from 33 voices**: Church Fathers (Irenaeus, Clement of Alexandria, Origen, Cyprian, Methodius, Hilary, Cyril of Jerusalem, Gregory Nazianzen, Gregory of Nyssa, Ambrose, Jerome, Chrysostom, Augustine, Cyril of Alexandria, Victor of Antioch, Gregory the Great, Pseudo-Jerome); medieval writers (Bede, Theophylact, Bernard of Clairvaux, Thomas Aquinas, Nicholas of Lyra); early modern commentators (Jansenius of Ghent, Worthington, Bellarmine, Tirinus, Cornelius a Lapide, Calmet, Witham); and modern voices (Haydock, John Henry Newman, Benedict XVI, Francis).
- **Readings view**: every verse of the four readings (Douay-Rheims), with all comments on it, oldest first, filterable by period and by type.
- **Threads**: ten themes followed across the centuries (the voice and the Word; levelling the road of the heart; confession opens the way; mercy and truth meet; God's patience; a fire that renews; watching; the Baptist's desert life; John's baptism; the shepherd).
- **Timeline**, **side-by-side comparison** of one verse across four periods, **author pages**, full-text **search**, and a print layout for handouts.

## Quotation, summary, interpretation

Every entry is labelled:

- **Direct quotation**: the author's words in a public-domain English translation (19th and early 20th century), with omissions marked `…`.
- **Summary**: our paraphrase. Used for papal texts from 2008-2023, which are copyrighted by Libreria Editrice Vaticana; each links to the full text on vatican.va.
- **Editor's note / interpretation**: context we add (thread introductions, notes on cards). Never presented as the author's words.

## Verification

`tools/verify.py` (Python 3, standard library only) downloads every source listed in `data/sources.json`, reduces both the source and each quotation to lowercase letters, and checks that every quoted segment occurs in the source. For OCR scans of printed books it accepts a segment at 96% letter similarity or more and reports it as `ocr`. It also checks the Bible text against Haydock's Douay-Rheims pages. Results go to `data/verification.json` and are shown on the site.

```
python3 tools/verify.py
```

Last run: 90 quotations matched exactly, 1 matched against a scan (99.6%), 0 failures; all 29 verses of the readings matched.

## Sources

All quotations come from public-domain translations, read online at:

- New Advent (Ante-Nicene and Nicene/Post-Nicene Fathers series, 1885-1896; Summa Theologiae, English Dominican translation, 1920s)
- Christian Classics Ethereal Library (Catena Aurea, vol. II, St. Mark, 1842)
- isidore.co (Catena Aurea, vol. III, St. Luke, Oxford 1843)
- Haydock's Catholic Bible Commentary, 1859 edition (johnblood.gitlab.io/haydock)
- The Newman Reader (Parochial and Plain Sermons)
- Internet Archive scans: Bellarmine, *Commentary on the Psalms*, trans. O'Sullivan (1866); Cornelius a Lapide, *Great Commentary*, vol. III, trans. Mossman (1908 ed.); *Sermons of St. Bernard on Advent & Christmas* (1909)
- vatican.va (summarised only)

The full bibliography with links is in `data/sources.json` and on the site's *Sources & method* page.

## Limitations

- Many patristic texts are quoted through Aquinas's *Catena Aurea*, which sometimes abridges. Attributions follow the Catena, including pseudonymous works ("Pseudo-Jerome", and Victor of Antioch quoted as Chrysostom).
- Haydock's notes are compilations; names in brackets inside a note are Haydock's own attributions.
- Origen and Clement of Alexandria are early Church writers, not canonized saints; Theophylact was a Byzantine archbishop; Newman preached the sermons quoted here as an Anglican.
- Dates on the timeline are approximate dates of the works quoted.

## Structure

```
index.html  style.css  app.js     static site, no build step
data/readings.json                Douay-Rheims text of the four readings
data/commentary.json              entries (refs, author, mode, text, source, locus)
data/authors.json                 authors with dates, period and role
data/sources.json                 bibliography and source URLs
data/threads.json                 thematic threads
data/verification.json            output of tools/verify.py
tools/verify.py                   quotation checker
```

To run locally: `python3 -m http.server` in the repository and open http://localhost:8000.

## Licence

Code: MIT. Project-written data (summaries, notes, metadata): CC0. Quoted texts are public domain in the translations cited.
