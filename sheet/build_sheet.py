"""Build the AppSheet-ready SCI-TRACK workbook from the same sample data the beta app uses."""
import json
import subprocess
from datetime import datetime, timedelta
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "sheet" / "SCI-TRACK_Database_Sample.xlsx"

raw = subprocess.run(
    ["node", "-e", "const {generateSample}=require('./src/sample.js');process.stdout.write(JSON.stringify(generateSample()))"],
    cwd=ROOT, capture_output=True, text=True, check=True,
).stdout
data = json.loads(raw)

BANDS = [(96, 100, "Mastered"), (86, 95, "Closely Approximating Mastery"), (66, 85, "Moving Towards Mastery"),
         (35, 65, "Average Mastery"), (15, 34, "Low Mastery"), (5, 14, "Very Low Mastery"), (0, 4, "Absolutely No Mastery")]
POSITIONS = ["Teacher I", "Teacher II", "Teacher III", "Teacher IV", "Teacher V", "Teacher VI", "Teacher VII",
             "Master Teacher I", "Master Teacher II", "Master Teacher III", "Master Teacher IV", "Master Teacher V"]
SPECS = ["Biology", "Chemistry", "Physics", "Earth Science", "General Science", "Non-science major"]
ROLES = ["Division Supervisor", "CID", "School Head", "Science Coordinator", "Teacher"]
LEVELS = ["Secondary", "Integrated", "Elementary"]


def descriptor(mps):
    for lo, _hi, name in BANDS:
        if mps >= lo:
            return name
    return BANDS[-1][2]


def manila(iso):
    dt = datetime.strptime(iso[:19], "%Y-%m-%dT%H:%M:%S")
    return dt + timedelta(hours=8)


HEAD_FILL = PatternFill("solid", fgColor="1F48C2")
HEAD_FONT = Font(bold=True, color="FFFFFF")
TITLE_FONT = Font(bold=True, size=16)
H2_FONT = Font(bold=True, size=12, color="1F48C2")
WRAP = Alignment(wrap_text=True, vertical="top")

wb = Workbook()


def data_sheet(title, headers, rows, widths, color, formats=None):
    ws = wb.create_sheet(title)
    ws.append(headers)
    for r in rows:
        ws.append(r)
    for i, h in enumerate(headers, start=1):
        c = ws.cell(row=1, column=i)
        c.fill, c.font = HEAD_FILL, HEAD_FONT
        ws.column_dimensions[get_column_letter(i)].width = widths[i - 1]
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    ws.sheet_properties.tabColor = color
    for col, fmt in (formats or {}).items():
        for row in ws.iter_rows(min_row=2, min_col=col, max_col=col):
            for c in row:
                c.number_format = fmt
    return ws


def add_list_validation(ws, col_letter, formula, n_rows=2000):
    dv = DataValidation(type="list", formula1=formula, allow_blank=True, showDropDown=False)
    dv.error = "Choose a value from the list."
    dv.errorTitle = "Not in the list"
    ws.add_data_validation(dv)
    dv.add(f"{col_letter}2:{col_letter}{n_rows}")


# ---------------- README ----------------
readme = wb.active
readme.title = "README"
readme.sheet_properties.tabColor = "131722"
readme.column_dimensions["A"].width = 120
lines = [
    ("SCI-TRACK database (sample)", TITLE_FONT),
    ("This file is the database behind the SCI-TRACK AppSheet app and Looker Studio reports. Every row in the data tabs is fictional sample data from the SCI-TRACK beta. Delete the sample rows before entering real records.", None),
    ("", None),
    ("1. Before you start", H2_FONT),
    ("• Make a copy into the division's Google account (File > Make a copy). The account that owns this file owns the data, so don't run it from a personal account.", None),
    ("• Keep edit access to this Sheet with the owner only. Everyone else uses the AppSheet app. Anyone who can edit the Sheet can bypass the app's validation and security filters.", None),
    ("• Don't rename tabs or column headers, and don't add rows above the header row.", None),
    ("• Don't store learner names or other learner details. Results are recorded per section (class), not per learner.", None),
    ("", None),
    ("2. Create the AppSheet app", H2_FONT),
    ("• In this Sheet: Extensions > AppSheet > Create an app.", None),
    ("• In the AppSheet editor, open Data and add these tabs as tables: Users, Schools, Teachers, Classes, Results, LMC. Don't add README, AppSheet_Setup or Lookups. If AppSheet added them, remove them from Data (this doesn't delete the tabs).", None),
    ("• Set each column's type, key, formulas and validation exactly as listed in the AppSheet_Setup tab.", None),
    ("• Security > Require user sign-in: ON. Share the app only with the people listed in the Users tab.", None),
    ("• Add the security filters and table update rules from the AppSheet_Setup tab. They make each person see and change only their own scope: division staff see everything, school heads and coordinators see their school, teachers see their own classes.", None),
    ("• Fill the Users tab with real email addresses before sharing. Role must be exactly one of: Division Supervisor, CID, School Head, Science Coordinator, Teacher.", None),
    ("", None),
    ("3. Looker Studio (division staff)", H2_FONT),
    ("• lookerstudio.google.com > Create > Report > Google Sheets > this file > Results tab (first row as headers). Add the LMC tab as a second data source.", None),
    ("• Add a calculated field named Pooled_MPS:  SUM(Mean_Score * Takers) / SUM(Items * Takers) * 100", None),
    ("• Use Pooled_MPS for every MPS chart. Don't average the MPS column: a plain average gives a 20-learner section the same weight as a 48-learner section.", None),
    ("• Add a calculated field named Period:  CONCAT(School_Year, \" \", Quarter)  and use it as the dimension for trend charts. It sorts in the right order.", None),
    ("• Suggested charts: scorecard of Pooled_MPS; bar chart of Pooled_MPS by School_ID and by Grade; line chart of Pooled_MPS by Period; table of Competency with Record Count and average Percent_Correct from LMC.", None),
    ("• By default, a Looker Studio report shows every row to everyone who can view it. Share it only with division staff. School and teacher views belong in the AppSheet app, where the security filters apply.", None),
    ("", None),
    ("4. How MPS is worked out", H2_FONT),
    ("• Section MPS = Mean_Score / Items × 100. A group's MPS (school, grade, division) is pooled: total correct answers / total possible answers across every learner who took the test.", None),
    ("• Descriptors follow DepEd's seven mastery levels: 96–100 Mastered, 86–95 Closely Approximating Mastery, 66–85 Moving Towards Mastery, 35–65 Average Mastery, 15–34 Low Mastery, 5–14 Very Low Mastery, 0–4 Absolutely No Mastery.", None),
]
for i, (text, font) in enumerate(lines, start=1):
    c = readme.cell(row=i, column=1, value=text)
    c.alignment = WRAP
    if font:
        c.font = font

# ---------------- AppSheet_Setup ----------------
role = 'LOOKUP(USEREMAIL(), "Users", "Email", "Role")'
division = f'IN({role}, LIST("Division Supervisor", "CID"))'
school_of_user = 'LOOKUP(USEREMAIL(), "Users", "Email", "School_ID")'
teacher_of_user = 'LOOKUP(USEREMAIL(), "Users", "Email", "Teacher_ID")'
scope_filter = (f'OR({division}, AND(IN({role}, LIST("School Head", "Science Coordinator")), [School_ID] = {school_of_user}), '
                f'[Teacher_ID] = {teacher_of_user})')
descriptor_formula = ('IFS([MPS] >= 96, "Mastered", [MPS] >= 86, "Closely Approximating Mastery", [MPS] >= 66, "Moving Towards Mastery", '
                      '[MPS] >= 35, "Average Mastery", [MPS] >= 15, "Low Mastery", [MPS] >= 5, "Very Low Mastery", TRUE, "Absolutely No Mastery")')
dup_check = ('ISBLANK(FILTER("Results", AND([Class_ID] = [_THISROW].[Class_ID], [Quarter] = [_THISROW].[Quarter], '
             '[Result_ID] <> [_THISROW].[Result_ID])))')
setup_rows = [
    ("Users", "Email", "Email", "Key", "One row per person who uses the app."),
    ("Users", "Role", "Enum", "Values: Division Supervisor, CID, School Head, Science Coordinator, Teacher", "Drives every security filter."),
    ("Users", "School_ID", "Ref", "Source table: Schools", "Blank for division staff."),
    ("Users", "Teacher_ID", "Ref", "Source table: Teachers", "Only for teachers."),
    ("Schools", "School_ID", "Text", "Key. Label: School_Name", "Use the DepEd School ID."),
    ("Teachers", "Teacher_ID", "Text", "Key. Initial value: UNIQUEID()", ""),
    ("Teachers", "Teacher_Name", "Name", "Label", ""),
    ("Teachers", "School_ID", "Ref", "Source table: Schools", ""),
    ("Teachers", "Position", "Enum", "Values from Lookups column E", ""),
    ("Teachers", "Specialization", "Enum", "Values from Lookups column F", "Non-science major marks out-of-field teaching."),
    ("Classes", "Class_ID", "Text", "Key. Initial value: UNIQUEID()", "One row per section per school year."),
    ("Classes", "School_Year", "Enum", "Values like 2026-2027", ""),
    ("Classes", "School_ID", "Ref", "Source table: Schools", ""),
    ("Classes", "Teacher_ID", "Ref", "Source table: Teachers. Valid if: SELECT(Teachers[Teacher_ID], [School_ID] = [_THISROW].[School_ID])", "Only teachers from the same school."),
    ("Classes", "Grade", "Enum", "Values: 3, 4, 5, 6, 7, 8, 9, 10 (base type Number)", ""),
    ("Classes", "Learners", "Number", "Valid if: AND([_THIS] >= 1, [_THIS] <= 100)", "Enrolled learners in the section."),
    ("Results", "Result_ID", "Text", "Key. Initial value: UNIQUEID()", ""),
    ("Results", "Class_ID", "Ref", "Source table: Classes", "Security filters limit the list to the user's own classes."),
    ("Results", "School_Year", "Text", "App formula: [Class_ID].[School_Year]", "Copied from the class so Looker Studio needs no joins."),
    ("Results", "Quarter", "Enum", f"Values: Q1, Q2, Q3, Q4. Valid if: {dup_check}. Invalid value error: This class already has a result for this quarter.", "Stops duplicate submissions."),
    ("Results", "School_ID", "Ref", "Source table: Schools. App formula: [Class_ID].[School_ID]", ""),
    ("Results", "Teacher_ID", "Ref", "Source table: Teachers. App formula: [Class_ID].[Teacher_ID]", ""),
    ("Results", "Grade", "Number", "App formula: [Class_ID].[Grade]", ""),
    ("Results", "Section", "Text", "App formula: [Class_ID].[Section]", ""),
    ("Results", "Items", "Number", "Valid if: AND([_THIS] >= 1, [_THIS] <= 300)", "Number of test items."),
    ("Results", "Takers", "Number", "Valid if: AND([_THIS] >= 1, [_THIS] <= [Class_ID].[Learners])", "Learners who took the test."),
    ("Results", "Mean_Score", "Decimal", "Valid if: AND([_THIS] >= 0, [_THIS] <= [Items])", ""),
    ("Results", "MPS", "Decimal", "App formula: [Mean_Score] / [Items] * 100. Decimal digits: 2", ""),
    ("Results", "Descriptor", "Text", f"App formula: {descriptor_formula}", "DepEd mastery levels."),
    ("Results", "Encoded_By", "Email", "Initial value: USEREMAIL(). Editable: OFF", ""),
    ("Results", "Encoded_At", "DateTime", "Initial value: NOW(). Editable: OFF", ""),
    ("LMC", "LMC_ID", "Text", "Key. Initial value: UNIQUEID()", "One row per least mastered competency."),
    ("LMC", "Result_ID", "Ref", "Source table: Results. Is a part of: ON", "Lets teachers add competencies inside the Results form."),
    ("LMC", "School_Year, Quarter, School_ID, Teacher_ID, Grade", "Text / Ref / Number", "App formulas: [Result_ID].[School_Year], [Result_ID].[Quarter], [Result_ID].[School_ID], [Result_ID].[Teacher_ID], [Result_ID].[Grade]", "Copied so LMC can be filtered and charted on its own."),
    ("LMC", "Competency", "Text", "Required", ""),
    ("LMC", "Percent_Correct", "Decimal", "Valid if: AND([_THIS] >= 0, [_THIS] <= 100)", ""),
    ("SECURITY FILTERS", "", "", "", "Security > Security filters"),
    ("Classes, Results, LMC", "", "Filter", scope_filter, "Division sees all; school heads and coordinators their school; teachers their own classes."),
    ("Teachers", "", "Filter", f"OR({division}, [School_ID] = {school_of_user}, [Teacher_ID] = {teacher_of_user})", ""),
    ("Schools", "", "Filter", f"OR({division}, [School_ID] = {school_of_user})", ""),
    ("Users", "", "Filter", f'OR({division}, [Email] = USEREMAIL())', ""),
    ("TABLE UPDATE RULES", "", "", "", "Data > table > Are updates allowed? (use the expression option)"),
    ("Schools, Users", "", "Updates", f'IF({division}, "ALL_CHANGES", "READ_ONLY")', "Only division staff change schools and users."),
    ("Teachers, Classes", "", "Updates", f'IF(IN({role}, LIST("Division Supervisor", "CID", "Science Coordinator")), "ALL_CHANGES", "READ_ONLY")', "Coordinators maintain their school's teachers and classes."),
    ("Results, LMC", "", "Updates", f'IF({role} = "School Head", "READ_ONLY", "ALL_CHANGES")', "School heads review; others submit."),
]
ws = data_sheet("AppSheet_Setup", ["Table", "Column", "Type", "Setting", "Why"], setup_rows, [22, 30, 14, 110, 50], "6250D6")
for row in ws.iter_rows(min_row=2):
    for c in row:
        c.alignment = WRAP
    if row[0].value in ("SECURITY FILTERS", "TABLE UPDATE RULES"):
        for c in row:
            c.font = Font(bold=True, color="1F48C2")

# ---------------- Users ----------------
first_teacher = data["teachers"][0]
users = [
    ("division.supervisor@example.com", "Sample Division Science Supervisor", "Division Supervisor", "", ""),
    ("cid.chief@example.com", "Sample CID Chief", "CID", "", ""),
    ("head.s01@example.com", "Sample School Head (S01)", "School Head", "S01", ""),
    ("coordinator.s01@example.com", "Sample Science Coordinator (S01)", "Science Coordinator", "S01", ""),
    (f"teacher.{first_teacher['id'].lower()}@example.com", first_teacher["name"], "Teacher", first_teacher["school_id"], first_teacher["id"]),
]
ws = data_sheet("Users", ["Email", "Name", "Role", "School_ID", "Teacher_ID"], users, [36, 36, 22, 12, 12], "0CA30C")
add_list_validation(ws, "C", "=Lookups!$D$2:$D$6")

# ---------------- Schools / Teachers / Classes ----------------
ws = data_sheet("Schools", ["School_ID", "School_Name", "District", "Level"],
                [(s["id"], s["name"], s["district"], s["level"]) for s in data["schools"]], [12, 36, 20, 14], "2A78D6")
add_list_validation(ws, "D", '"Secondary,Integrated,Elementary"')
ws = data_sheet("Teachers", ["Teacher_ID", "Teacher_Name", "School_ID", "Position", "Specialization"],
                [(t["id"], t["name"], t["school_id"], t["position"], t["specialization"]) for t in data["teachers"]], [12, 26, 12, 20, 20], "2A78D6")
add_list_validation(ws, "D", "=Lookups!$E$2:$E$13")
add_list_validation(ws, "E", "=Lookups!$F$2:$F$7")
ws = data_sheet("Classes", ["Class_ID", "School_Year", "School_ID", "Teacher_ID", "Grade", "Section", "Learners"],
                [(c["id"], c["sy"], c["school_id"], c["teacher_id"], c["grade"], c["section"], c["learners"]) for c in data["classes"]],
                [20, 13, 12, 12, 8, 14, 10], "2A78D6")
add_list_validation(ws, "E", '"3,4,5,6,7,8,9,10"')

# ---------------- Results / LMC ----------------
cls = {c["id"]: c for c in data["classes"]}
res_rows, lmc_rows = [], []
for r in data["results"]:
    c = cls[r["class_id"]]
    mps = round(r["mean"] / r["items"] * 100, 2)
    res_rows.append((r["id"], r["sy"], f"Q{r['quarter']}", r["class_id"], c["school_id"], c["teacher_id"], c["grade"], c["section"],
                     r["items"], r["takers"], r["mean"], mps, descriptor(mps), "sample@example.com", manila(r["encoded_at"])))
    for i, l in enumerate(r["lmc"], start=1):
        lmc_rows.append((f"{r['id']}_L{i}", r["id"], r["sy"], f"Q{r['quarter']}", c["school_id"], c["teacher_id"], c["grade"], l["competency"], l["pct"]))
ws = data_sheet("Results", ["Result_ID", "School_Year", "Quarter", "Class_ID", "School_ID", "Teacher_ID", "Grade", "Section", "Items", "Takers",
                            "Mean_Score", "MPS", "Descriptor", "Encoded_By", "Encoded_At"], res_rows,
                [34, 12, 9, 20, 10, 11, 7, 12, 7, 8, 11, 8, 28, 22, 17], "EB6834", {11: "0.00", 12: "0.00", 15: "yyyy-mm-dd hh:mm"})
add_list_validation(ws, "C", '"Q1,Q2,Q3,Q4"', 5000)
data_sheet("LMC", ["LMC_ID", "Result_ID", "School_Year", "Quarter", "School_ID", "Teacher_ID", "Grade", "Competency", "Percent_Correct"],
           lmc_rows, [38, 34, 12, 9, 10, 11, 7, 44, 15], "EB6834")

# ---------------- Lookups ----------------
ws = wb.create_sheet("Lookups")
ws.sheet_properties.tabColor = "949DAF"
heads = ["Min_MPS", "Max_MPS", "Descriptor", "Role", "Position", "Specialization", "Level", "Grade", "Quarter"]
ws.append(heads)
cols = [
    [b[0] for b in BANDS], [b[1] for b in BANDS], [b[2] for b in BANDS], ROLES, POSITIONS, SPECS, LEVELS,
    [3, 4, 5, 6, 7, 8, 9, 10], ["Q1", "Q2", "Q3", "Q4"],
]
for ci, values in enumerate(cols, start=1):
    for ri, v in enumerate(values, start=2):
        ws.cell(row=ri, column=ci, value=v)
for i in range(1, len(heads) + 1):
    c = ws.cell(row=1, column=i)
    c.fill, c.font = HEAD_FILL, HEAD_FONT
    ws.column_dimensions[get_column_letter(i)].width = [9, 9, 30, 22, 20, 20, 12, 7, 9][i - 1]
ws.freeze_panes = "A2"

wb.save(OUT)
print("saved", OUT, "| results", len(res_rows), "| lmc", len(lmc_rows), "| classes", len(data["classes"]))
