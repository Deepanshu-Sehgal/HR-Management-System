def departments(employees, db):
    return [db.get_department(employee.department_id) for employee in employees]
