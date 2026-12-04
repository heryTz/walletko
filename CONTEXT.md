# Walletko

Personal budgeting: incomes are poured into pots, expenses are paid from them.

## Language

### Pots and allocation

**Pot**:
A named envelope of money owned by a user, with a balance fed by incomes and drained by expenses.
_Avoid_: Envelope, bucket, account

**Default pot**:
The one pot every user always has, which cannot be archived and receives the leftover cents of every income.
_Avoid_: Main pot, fallback pot

**Split**:
The percentages of all pots, summing to 100, used to share the remainder of an income after allocation rules.
_Avoid_: Repartition, distribution

**Allocation**:
The amount of one income given to one pot, fixed when the income is created.
_Avoid_: Pour, share

**Allocation rule**:
An ordered instruction that gives a pot a fixed amount or a percentage of what remains of an income when the income matches its criteria.
_Avoid_: Pour rule, pot rule, routing rule

**Criteria**:
The matching condition of an allocation rule: a name the income contains and a set of tags the income has any of; an empty criteria matches every income.
_Avoid_: Filter, condition, query
