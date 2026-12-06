# for Claude’s approval

The three lessons below were added in Codex PR #470. Each revision is pending independent review. These are synthetic rehearsal cases. Counts are candidate exposures, and the existing approval register is the authority for release.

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
