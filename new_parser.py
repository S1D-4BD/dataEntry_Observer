import os
import re
from datetime import datetime
import pandas as pd
from typing import List, Dict


def process_log_file(file_path: str, form_type: str) -> List[Dict]:
    with open(file_path, "r") as f:
        content = f.read()

    # Extract all save clicks with timestamps
    save_pattern = (
        r"Save clicked - ID: ([^-]+) - (\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})"
    )
    saves = re.finditer(save_pattern, content)

    records = {}
    lines = content.split("\n")

    widgets_revisit_dict = count_widget_backtracking(lines)
    widget_switching_delays = calculate_widget_switching_delays(lines)

    timestamps = [
        (line.split(" - ")[-1], i) for i, line in enumerate(lines) if " - 2025-" in line
    ]

    form_start_pattern = r"Form - Started - (\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})"
    form_start_match = re.search(form_start_pattern, content)
    if form_start_match:
        for line in lines[1:]:  # Skip Form - Started line
            if " - 2025-" in line:
                first_action_time = datetime.strptime(
                    line.split(" - ")[-1], "%Y-%m-%d %H:%M:%S"
                )
                timestamps[0] = (
                    first_action_time.strftime("%Y-%m-%d %H:%M:%S"),
                    timestamps[0][1],
                )
                break

    for save in saves:
        record_id = save.group(1)
        save_time = datetime.strptime(save.group(2), "%Y-%m-%d %H:%M:%S")

        current_save_index = next(
            (i for i, (ts, _) in enumerate(timestamps) if ts == save.group(2)),
            None
        )
        if current_save_index is None:
            print(f"Timestamp not found for Save clicked - ID: {record_id} - {save.group(2)} in {file_path}")
            continue  #for dbug

        if record_id not in records:
            #
            prev_save_index = next(
                (
                    i
                    for i, (_, idx) in enumerate(timestamps)
                    if idx > (prev_save_index if "prev_save_index" in locals() else -1)
                ),
                0,
            )
            start_time = datetime.strptime(
                timestamps[prev_save_index][0], "%Y-%m-%d %H:%M:%S"
            )

            if prev_save_index > 0:
                time_of_line_before_start_time = datetime.strptime(
                    timestamps[prev_save_index - 1][0], "%Y-%m-%d %H:%M:%S"
                )
            else:
                time_of_line_before_start_time = start_time

            record_start_hesitation_time = (
                start_time - time_of_line_before_start_time
            ).total_seconds()
            initial_save_time = (save_time - start_time).total_seconds()

            widgets = set()
            for line in lines[prev_save_index:current_save_index]:
                parts = line.split(" - ")
                if len(parts) >= 2:
                    widgets.add(parts[0].strip())

            records[record_id] = {
                "RecordID": record_id,
                "FormType": form_type,
                "InitialSaveTime": initial_save_time,
                "EditCount": 0,
                "LogLinesCount": current_save_index - prev_save_index,
                "UsedWidgetsCount": len(widgets),
                "RecordStartHesitationTime": record_start_hesitation_time,
                "WidgetsRevisitCount": widgets_revisit_dict.get(record_id, 0),
                "AverageWidgetSwitchingDelay": round(widget_switching_delays.get(record_id, 0), 2),
            }
        else:
            records[record_id]["EditCount"] += 1

        # prev_save_index = next(
        #     i for i, (ts, _) in enumerate(timestamps) if ts == save.group(2)
        # )
        prev_save_index = current_save_index

    return list(records.values())


def process_all_logs(config: List[Dict]) -> pd.DataFrame:
    all_records = []

    for form_config in config:
        form_type = form_config["form"]
        base_path = form_config["path"]

        for root, _, files in os.walk(base_path):
            for file in files:
                if file.endswith(".log"):
                    file_path = os.path.join(root, file)
                    records = process_log_file(file_path, form_type)
                    all_records.extend(records)

    return pd.DataFrame(all_records)


def count_widget_backtracking(log_lines):
    """
    Counts how many times a user went back to a widget for each record in a log file.

    Args:
        log_lines: List of strings containing the log lines

    Returns:
        Dictionary with Record IDs as keys and backtracking counts as values
    """
    result = {}
    chunks = {}
    current_chunk = []
    current_id = None
    form_started = False

    # Split into chunks by "Save clicked" events
    for line in log_lines:
        line = line.strip()

        # Start tracking after form is started
        if "Form - Started" in line:
            form_started = True
            continue

        if not form_started:
            continue

        # Save event marks the end of a chunk
        if "Save clicked - ID:" in line or "Save clicked - ID" in line:
            # Extract the record ID
            id_match = re.search(r"ID: ([^-\s]+)", line)
            if id_match:
                current_id = id_match.group(1)
                if current_chunk:
                    chunks[current_id] = current_chunk
                current_chunk = []
        else:
            current_chunk.append(line)

    # Process each chunk to count backtracking
    for record_id, chunk_lines in chunks.items():
        widget_sequence = []
        current_widget = None
        visited_widgets = set()
        back_count = 0
        widget_lines_count = {}

        # Track widget sequence and count lines per widget occurrence
        for line in chunk_lines:
            if not line:
                continue

            # Extract widget name
            widget_match = re.match(r"^([A-Za-z0-9 /#]+) - ", line)
            if not widget_match:
                continue

            widget = widget_match.group(1).strip()

            # Track widget sequence (only when changing widgets)
            if widget != current_widget:
                widget_sequence.append(widget)
                current_widget = widget
                # Initialize count for this widget occurrence
                if widget not in widget_lines_count:
                    widget_lines_count[widget] = [1]
                else:
                    widget_lines_count[widget].append(1)
            else:
                # Increment count for current occurrence
                widget_lines_count[widget][-1] += 1

        # Count backtracking instances
        for i, widget in enumerate(widget_sequence):
            if widget in visited_widgets:
                # Find occurrence index
                occurrence_idx = sum(1 for w in widget_sequence[:i] if w == widget)
                # Count as backtracking if at least 2 lines in this occurrence
                if widget_lines_count[widget][occurrence_idx] >= 2:
                    back_count += 1
            else:
                visited_widgets.add(widget)

        result[record_id] = back_count

    return result


def calculate_widget_switching_delays(log_lines):
    """
    Calculate average delay when switching between widgets for each record.

    Args:
        log_lines: List of strings containing log lines

    Returns:
        Dictionary mapping Record IDs to average switch delays in seconds
    """
    from datetime import datetime
    import re

    result = {}
    chunks = {}
    current_chunk = []
    current_id = None
    form_started = False

    # Split into chunks by "Save clicked" events
    for line in log_lines:
        line = line.strip()

        if "Form - Started" in line:
            form_started = True
            continue

        if not form_started:
            continue

        if "Save clicked - ID:" in line or "Save clicked - ID" in line:
            id_match = re.search(r"ID: ([A-Z0-9]+)", line)
            if id_match:
                current_id = id_match.group(1)
                if current_chunk:
                    chunks[current_id] = current_chunk
                current_chunk = []
        else:
            current_chunk.append(line)

    # Process each chunk to calculate switching delays
    for record_id, chunk_lines in chunks.items():
        current_widget = None
        last_timestamp = None
        delays = []

        for line in chunk_lines:
            if not line:
                continue

            # Extract widget name and timestamp
            match = re.match(r"^([A-Za-z0-9 /#]+) - .+ - (\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})", line)
            if not match:
                continue

            widget, timestamp_str = match.groups()
            timestamp = datetime.strptime(timestamp_str, "%Y-%m-%d %H:%M:%S")

            # If widget changed, calculate delay
            if widget != current_widget and current_widget is not None:
                if last_timestamp is not None:
                    delay = (timestamp - last_timestamp).total_seconds()
                    delays.append(delay)

            current_widget = widget
            last_timestamp = timestamp

        # Calculate average delay
        if delays:
            result[record_id] = sum(delays) / len(delays)
        else:
            result[record_id] = 0

    return result


def main(config: List[Dict]):
    df = process_all_logs(config)

    # df = df.sort_values(["FormType", "ID"])

    df.to_csv("form_analysis.csv", index=False)
    print(f"Processed {len(df)} records from {df['FormType'].nunique()} form types.")


if __name__ == "__main__":
    forms_config = [
        {
            "form": "conference",
            "path": "m_conference_registration/logs",
            "prefix": "conf_",
            "columns": [
                "ParticipantID",
                "Email",
                "MealPreference",
                "Allergic",
                "TopicOfInterest",
                "WebsiteRating",
                "ReminderDate",
                "PreviousVersionsParticipated",
            ],
        },
        {
            "form": "employee",
            "path": "m_employee_onboarding/logs",
            "prefix": "emp_",
            "columns": [
                "EmployeeID",
                "PhoneNumber",
                "JobStartDate",
                "PositionTitle",
                "WorkplaceAmenities",
                "RemoteWorkHours",
                "UniformColor",
            ],
        },
    ]

    student_forms = [
        {
            "form": "open",
            "path": "m_tiny_studium/logs/v1_open",
            "prefix": "open_",
        },
        {
            "form": "predetermined",
            "path": "m_tiny_studium/logs/v2_predetermined",
            "prefix": "predet_",
        },
        {
            "form": "controlled",
            "path": "m_tiny_studium/logs/v3_controlled",
            "prefix": "ctrl_",
        },
    ]

    std_columns = [
        "StudentID",
        "Q1",
        "Q2",
        "Q3",
        "Total",
        "StudentFeedback",
        "MarkedForAttention",
    ]

    for form in student_forms:
        form["columns"] = std_columns

    all_forms = forms_config + student_forms

    main(all_forms)
