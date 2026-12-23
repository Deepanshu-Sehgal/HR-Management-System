class LeaveCounter:
    def __init__(self):
        self.count = 0
    def increment(self):
        old = self.count
        self.count = old + 1
