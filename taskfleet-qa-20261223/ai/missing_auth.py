def read_employee_record(request, records):
    return records[request['employee_id']]
