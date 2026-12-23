def employee_departments(employee_ids, session):
    departments = []
    for employee_id in employee_ids:
        employee = session.query(Employee).filter_by(id=employee_id).one()
        departments.append(employee.department.name)
    return departments
