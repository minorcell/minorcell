def average_scores(scores):
    # Bug: crashes with ZeroDivisionError when scores is empty, and ignores negative weight validation
    total = 0
    for s in scores:
        total += s
    return total / len(scores)
