# for Claude’s approval

The first three lessons were added in Codex PR #470. Four more pending revisions appear in the second batch below. Each revision is pending independent review. These are synthetic rehearsal cases. Counts are candidate exposures, and the existing approval register is the authority for release.

## MATH.sets-relations.cartesian-product#read_ordered_pairs

Revision `sha256:43388ddaaf38acd2977f505232a347548abf0d3d70380f986af2d6be972e285d`. The rehearsal contains 8 `cartesianSwap` cases. Review the mathematical explanation, its diagnostic fit, its syllabus placement, and the independence of the guided and check questions.

In A × B, each ordered pair starts with an element of A and ends with an element of B.

The pairs are (2, 0), (2, 3), (4, 0) and (4, 3). Their second entries are 0, 3, 0 and 3. List each value once to get B = {0, 3}. The first entries give A = {2, 4}.

demonstration

instance `gen:apcartset:2,2,2,0,1`  
guided `gen:apcartset:2,3,2,0,0`  
check `gen:apcartset:3,2,4,5,1`  

## MATH.algebra.quadratics#both_factors

Revision `sha256:2237f2422431965f776d0b71376415375a82192571af0cc6fbd7fa4739acb6a5`. The rehearsal contains 6 `quadraticPlusOnly` cases. Review the mathematical explanation, its diagnostic fit, its syllabus placement, and the independence of the guided and check questions.

The equation 2x² − 5x + 3 = 0 factors as (x − 1)(2x − 3) = 0. A product is zero if either factor is zero.

From x − 1 = 0 we get x = 1. From 2x − 3 = 0 we get x = 3/2. Each value makes the original product zero, so give both.

instance `gen:auqsplit:1,-1,2,-3`  
guided `gen:auqsplit:3,-1,6,7`  
check `gen:auqsplit:2,1,2,3`  

## MATH.algebra.quadratics#requested_quantity

Revision `sha256:090d425e1adf5ba58257a15178f7de640a06fdfb209d08546793d6f6e27d1844`. The rehearsal contains 3 `pickLargerRoot` cases. Review the mathematical explanation, its diagnostic fit, its syllabus placement, and the independence of the guided and check questions.

Let x be the brother’s age. Vikram is eight years older, so his age is x + 8. The product gives x(x + 8) = 768.

Factoring gives (x − 24)(x + 32) = 0. An age must be positive, so x = 24. Vikram is 32, but the question asks for his brother’s age, 24.

instance `gen:auqwp:1,24,8,1`  
guided `gen:auqwp:3,30,8,1:mc`  
check `gen:auqwp:1,27,6,1`  

## Automatic teaching checks

Ordered pairs and the family-scoped requested-quantity revision pass the existing teaching contract. The both-factors screen is on hold. Its current revision has no machine-checked section. In a local test, declaring its actual family exposed `worked-unverified` for the pair of fractional roots. Keep it pending until a verifiable worked example passes the unchanged contract. Screen text, family membership and distinct check items also need independent review before any decision.

## Second batch for independent Claude review

The 13 observed wrong answers matched the diagnostic in local tests. Recovery gains have not been measured. The authored source snapshot is [bddb4ec8](https://github.com/premsethutmc/openpath/commit/bddb4ec88b4c9f9f49623db9fe43ba00eab5c0be). It has the same tree and parent as the original Codex authorship commit recorded in the register, and includes the original commit payload for independent verification. All four revisions passed the automatic teaching checks and remain pending.

### Recover the length scale from areas

Revision `sha256:644712b67dc305f2dc8b8e04fdf34df5e834ddebb529c8e7b91f2dfb97a4f42a` targets `area-ratio-for-sides` in `amsarea`.

Recover the length scale from areas (`gen:amsarea:1,2,3,4`)

The larger triangle has area 36 cm² and the smaller has area 16 cm². Both the base and the height grew, so their shared length factor multiplied by itself gives 36/16.

The positive square root is 3/2. The corresponding side grows from 2 cm to 3 cm. Using the whole area factor on a side would count the stretch twice.

Check the side against the area (`gen:amsarea:1,1,2,10`)

An answer of 12 cm would scale the 3 cm side by four. That would scale the area by sixteen. The area only grew from 10 cm² to 40 cm², so double the side to get 6 cm.

Guided (`gen:amsarea:1,3,8,5`). Two similar triangles have areas 45 cm² and 320 cm². A side in the smaller one measures 6 cm. Find the length factor from the two areas, then give the corresponding length in the larger triangle in cm. Expected answer: `16`.

Check (`gen:amsarea:1,4,7,12`). Two similar triangles cover 192 cm² and 588 cm². One side of the smaller triangle measures 4 cm. How long is its matching side, in cm? Expected answer: `7`.

### Scale both the base and the height

Revision `sha256:3e04615868ad2198442e082cd3c2492a77ebf8df602dda760449d259d0e170ee` targets `linear` in `amsarea`.

Scale both the base and the height (`gen:amsarea:0,2,3,4`)

Similar triangles stretch by the same factor along the base and the perpendicular height. The area is half their product, so the length factor enters twice.

Here the corresponding sides are in the ratio 2 to 3. Multiply the smaller area of 16 cm² by 3/2 twice. The larger area is 36 cm². Multiplying once would stretch only the base.

Stretch the triangle in both directions (`gen:amsarea:0,1,2,1`)

Doubling only the base would change 1 cm² to 2 cm². In the similar triangle the height doubles too. The area is 4 cm².

Guided (`gen:amsarea:0,2,3,10`). Two triangles are similar. Their corresponding sides are in the ratio 2 to 3, and the smaller area is 40 cm². Think about how both dimensions grow. Give the larger area in cm². Expected answer: `90`.

Check (`gen:amsarea:0,3,4,8`). In two similar triangles the corresponding sides are in the ratio 3 to 4. The smaller triangle covers 72 cm². What is the area of the larger triangle in cm²? Expected answer: `128`.

### Measure just the metal

Revision `sha256:b099508b7384002205b76d14f740efd2a0f7ba5d557f92dacdaef7419043af11` targets `outer-only` in `amshell`.

Measure just the metal (`gen:amshell:3,3,0`)

Imagine filling the cavity. The metal and the filling together make a solid ball of outer radius 6 cm. Removing the filling means subtracting a whole ball of inner radius 3 cm.

The outer volume is 288π cm³ and the cavity takes up 36π cm³. The metal occupies 252π cm³, so enter 252. For a hemispherical bowl, halve both volumes before subtracting.

What did the outside volume include? (`gen:amshell:2,1,0`)

An answer of 36 counts all the space inside the outer surface, including the empty middle. Subtract the volume of the cavity, a sphere with radius 2 cm. The metal occupies 76π/3 cm³, so enter 76/3.

Guided (`gen:amshell:2,1,1`). A hemispherical metal bowl has inner radius 2 cm and outer radius 3 cm. Imagine a solid hemisphere with the same outside. How much of its volume is metal after the cavity is removed? Give the coefficient of π in cubic centimetres. Expected answer: `38/3`.

Check (`gen:amshell:3,1,0`). A hollow metal ball has inner radius 3 cm and outer radius 4 cm. Its metal occupies Vπ cubic centimetres. What is the exact value of V? Expected answer: `148/3`.

### Label the legs from the marked angle

Revision `sha256:f2058e9c8f743df29a8352d7241504644c2fe50086c6ddc86ac77a6db6c4f129` targets `opposite-adjacent-swapped` in `anratio`.

Label the legs from the marked angle (`gen:anratio:2,3,4,0`)

Start at θ. The leg across from θ is opposite. The leg that touches θ and is not the hypotenuse is adjacent. Tangent is opposite divided by adjacent, so a tangent of 3/4 lets us draw those legs as 3 and 4 respectively.

The hypotenuse is 5 by Pythagoras. Sine uses opposite over hypotenuse, so sin θ is 3/5. For sec θ, use hypotenuse over adjacent. Keep the labels fixed when the requested ratio changes.

Which leg did the numerator measure? (`gen:anratio:2,4,3,0`)

With tangent 4/3, the opposite leg can be 4 and the adjacent leg 3. Using 3/5 for sine would put the adjacent leg over the hypotenuse. The opposite leg gives 4/5.

Guided (`gen:anratio:2,3,5,4`). Label the opposite and adjacent legs in a right triangle. If tan θ = 3/5, where θ is an acute angle, find sec θ. Give an exact answer. Expected answer: `√34/5`.

Check (`gen:anratio:2,5,7,0`). Use the marked angle in the right triangle. If tan θ = 5/7, where θ is an acute angle, find sin θ as an exact value. Expected answer: `5√74/74`.
