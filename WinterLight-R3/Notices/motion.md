# Motion clips

`anims.json` holds motion-capture clips from the Microsoft Rocketbox avatar library (https://github.com/microsoft/Microsoft-Rocketbox,
MIT License, © 2020 Microsoft — full text in `assets/avatars/LICENSE.md`): m_idle_breathe_01, idle/look variants, walk (slow / normal /
fast), run (slow / neutral / fast), m_crouch_idle and m_sit_chair_breathe_01. Converted by `tools/avatar_anims.js`: retargeted to the
20-bone avatar skeleton, root travel removed and heading normalised to +Z, stored as int16 quaternions per bone per frame.
