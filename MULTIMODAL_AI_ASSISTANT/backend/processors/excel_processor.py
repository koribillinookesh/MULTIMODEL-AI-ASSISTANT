import pandas as pd

def extract_excel_summary(path):
    sheets = pd.read_excel(path, sheet_name=None)
    return {name: {"rows": len(df), "columns": list(df.columns)} for name, df in sheets.items()}
