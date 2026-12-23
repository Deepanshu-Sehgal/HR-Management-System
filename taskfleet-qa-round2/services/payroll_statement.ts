import { getEmployee } from '../domain/employee_contract';
export function payrollLabel(): string {
  const employee = getEmployee();
  return employee.name.toUpperCase();
}
