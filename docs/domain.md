# The domain

The words Dialed uses, what each means, and the rules that hold between them. The interface uses the words in the left column only (see `design/foundations/voice.md`).

## Things

| Word        | Meaning                                                                                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Diary**   | Everything one person has logged. Each person has their own and cannot open another.                                                                                                                         |
| **Owner**   | The person who runs this Dialed and invites everyone else.                                                                                                                                                   |
| **Roaster** | Who sells a coffee.                                                                                                                                                                                          |
| **Coffee**  | One coffee from one roaster (and harvest). The thing an opinion is formed about.                                                                                                                             |
| **Bag**     | One purchase of a coffee: roast date, size, price. A Cometeer sleeve is a bag counted in capsules. A bag is open until it has a finished date.                                                               |
| **Cup**     | One coffee drunk and rated. Brewed **at home** (a bag, a brewer, recipe numbers) or ordered **at a café** (a place and a drink).                                                                             |
| **Brewer**  | A brewing device. Belongs to a **brew family**: drip machine, pour-over, immersion, espresso, capsule or other. The family decides which recipe fields a cup has.                                            |
| **Grinder** | A grinder, with its own **notation**: a plain number with a step (21, 5.5) or dotted places (0.8.1). A re-zeroed or re-burred grinder is a new grinder, because its numbers no longer mean the same thing.   |
| **Recipe**  | A named starting point for a cup.                                                                                                                                                                            |
| **Place**   | A café, roastery or shop.                                                                                                                                                                                    |
| **Verdict** | The rating set by hand for a whole bag of a coffee, with a note. Each bag has its own, so a coffee bought again keeps them apart. **Buy again** (yes, maybe, no) is asked with it and belongs to the coffee. |

## The rating scale

Every cup is rated 1 to 10 in half points. The meaning of each whole number is fixed here so scores stay comparable over years. The app shows numbers only.

|     |                          |     |                        |
| --- | ------------------------ | --- | ---------------------- |
| 10  | Among the best I've had  | 5   | Drinkable, forgettable |
| 9   | Exceptional              | 4   | Disappointing          |
| 8   | Great — I'd buy it again | 3   | Poor                   |
| 7   | Very good                | 2   | Bad                    |
| 6   | Good                     | 1   | Undrinkable            |

Stored as whole half-points, 2 (1.0) to 20 (10.0).

## Between friends

- **Friend**: someone else on this Dialed. The owner and each friend can always send to each other; two friends can once both have a name.
- **Send**: gives one friend a copy of a coffee, or of a café and what was ordered there, with a note and photos. The same coffee, or the same cup, goes to the same friend once.
- What arrives waits on Home until it is answered. **Want to try** (or **Want to visit**) puts it with the friend's own; one they already have is left as it is. **Not this time** puts it away, and the sender is not told.
- **Telling them**: after a verdict on a coffee from a friend, or a rated cup at a café from one, that figure can go back with a line. It is offered once and never sent by itself. When both a verdict and a café rating are there, the verdict goes.

## A coffee's figures

- **Best**: the highest-rated cup of it.
- **Average**: the average of its rated home cups.
- **Verdict**: set by hand, bag by bag. The coffee shows its newest bag's verdict; nothing is averaged across bags. In a list, a coffee's figure is its verdict, or its average until it has one.

## A bag's figures

- **Verdict**: what the whole bag was worth. Given from the bag's page, when the bag is finished, or on the cup form, where it can be nudged with each cup.
- **Average** and **Best**: of that bag's own rated cups.
- A coffee with no bags (one only ever had at a café) keeps one verdict of its own.

## The same coffee again

The same roaster and the same name is the same coffee, capitals aside. Adding it again adds a bag to the coffee already there.

## Taste

- **Extraction**: sour, balanced or bitter. **Strength**: weak, balanced or strong.
- **Flavors**: one vocabulary used two ways: the roaster's printed notes on a coffee, and what was tasted in a cup. The starter list is our own words; no copy of any published flavor wheel enters the repo.

## The cup form

- **Prefill order**: a chosen recipe → the last cup of this bag on this brewer → the last cup on this brewer → the family's defaults. The whole recipe block comes from one source, so the ratio is always one that was actually brewed. Rating, notes and flavors are never prefilled.
- **Weights and times** (Gear) says whether the form asks for dose, water, yield, time and temperature. Off, those rows are left out and nothing is saved in them, so a cup never holds a number nobody measured. A cup or recipe that already has one keeps it. New diaries start with it off and ask once, with the first brewer.
- **Grind** is prefilled separately, from the most recent cup on the grinder now chosen, and labelled when it came from a different coffee.
- **Next time**: a one-line note on a cup. It is shown at the top of the next cup of the same bag.

## Insights

Coffee traits (origin, process, variety, roast, roaster) count each coffee once, using its verdict or else its home-cup average, so the coffees brewed most do not dominate. A coffee whose process is Other counts under the name typed for it, when it has one. Brew family and flavor are counted per cup. Groups with fewer than three cups are left out.

## Units

Grams everywhere. Temperature in °C or °F by setting. A cup records the local date, and optionally the time, it was drunk. Money is stored in cents with its currency.
