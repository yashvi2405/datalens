# DataLens

Upload a CSV file and get a data quality report. Work in progress; full documentation comes in Step 14.

## Known issues

Found by running the whole app with the files in `samples/` and with deliberately awkward CSV files.

### Fixed

- **Very long numbers:** a number with hundreds of digits made the upload fail with a server error. Numbers beyond 1e300 are now left out of the statistics and chart.
- **Binary files renamed to `.csv`:** an image with a `.csv` name could cause a server error. A file whose header row contains null characters is now refused with "The file has no readable header row".

### Remaining

- **Commas only:** a file separated by semicolons is read as one text column.
- **UTF-8 or UTF-16 text only:** in other encodings, accented letters show as `�`.
- **Loose date check:** JavaScript's date parser accepts some values that are not dates, so a column of codes such as `Item-1` is reported as dates.
- **Unclosed quotes:** if a quote is never closed, the rest of the file is read as part of that row and counted as one malformed row.
- **Extremely wide files:** MongoDB limits a report to 16 MB. A file with 60,000 columns fails with a general server error; one with 5,000 columns works.
- **Average score rounding:** MongoDB rounds an exact half to the nearest even digit, so an average of 96.25 shows as 96.2.
