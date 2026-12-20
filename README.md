# sf_vtt: A Street Fighter Game System for VTT Foundry

Note: After my first steps with the Foundry API I use now Claude Code to get things done. Documentation of the code and unit tests will hopefully keep everything clean and consistent.

The game system iss designed to be implement the rules of Street Fighter: The Story Telling Game.

## Overall
1. PCs and NPCs have different character sheets.
2. As the needed attribute varies on a skill check, I added a dice roller tool, where one can set the overall number of dice and difficulty.

## Combat
3. The tool also provides easy to use means of entering a new initiative value and publishing it to the combat tracker.
4. The combat tracker keeps entered  initiative values hidden until the Storyteller reveals them at once.

## Items
5. Backgrounds can be added to a sheet via drag'n'drop from a compendium.
6. Maneuvers be added and edited directly in the sheet to create the maneuvers of a characters.
7. Combos can be added and edited directly in the sheet too.
