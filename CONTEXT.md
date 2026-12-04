# Walletko

Personal budgeting: incomes are poured into pots, expenses are paid from them.

## Language

### Pots and allocation

**Pot**:
A named envelope of money owned by a user, with a balance fed by incomes and drained by expenses.
_Avoid_: Envelope, bucket, account

**Default pot**:
The one pot every user always has, which cannot be archived and receives everything left of an income after all allocation rules.
_Avoid_: Main pot, fallback pot

**Allocation**:
The total amount of one income given to one pot, fixed when the income is created.
_Avoid_: Share

**Allocation rule**:
A step in the ordered pipe every income flows through: when the income matches its criteria, its pours take from what the previous rules left, and the rest passes on.
_Avoid_: Pour rule, pot rule, routing rule, split

**Pour**:
One line of an allocation rule giving a single pot either a fixed amount or a percentage of what entered the rule.
_Avoid_: Share, slice, allocation line

**Criteria**:
The matching condition of an allocation rule: a name the income contains and a set of tags the income has any of; an empty criteria matches every income.
_Avoid_: Filter, condition, query
