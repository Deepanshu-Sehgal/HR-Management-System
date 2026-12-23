export type Employee = { employeeId: string; fullName: string };
export function getEmployee(): Employee {
  return {employeeId: 'E-001', fullName: 'QA Test Employee'};
}
