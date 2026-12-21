describe("Leave register", () => {
  it("shows only approved leave and its total duration", () => {
    cy.visit("/");
    cy.get("#summary").should("have.text", "3 requests · 6 days");
    cy.get("#status").select("Approved");
    cy.get("#summary").should("have.text", "2 requests · 5 days");
    cy.get("tbody tr").should("have.length", 2);
    cy.get("tbody").should("contain", "Meera").and("not.contain", "Ravi");
  });
});
