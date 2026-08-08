class PuzzleHandler {
    handleInteraction(player, puzzle) {
        switch (puzzle.type) {
            case 'fuse':
                return {
                    success: true,
                    type: 'fuse',
                    puzzleId: puzzle.id,
                    data: {
                        solved: puzzle.solved,
                        installedFuses: puzzle.installedFuses,
                        requiredFuses: puzzle.requiredFuses,
                        // 🔧 Technician bisa lihat fuse berikutnya!
                        hint: player.role === 'TECHNICIAN'
                            ? (puzzle.requiredFuses[puzzle.installedFuses.length] || null)
                            : null
                    }
                };

            case 'door':
                return {
                    success: true,
                    type: 'door',
                    puzzleId: puzzle.id,
                    data: {
                        locked: puzzle.locked,
                        solved: puzzle.solved,
                        requires: puzzle.requires
                    }
                };

            default:
                return { success: false, message: 'Unknown puzzle type' };
        }
    }

    useItemOnPuzzle(item, puzzle) {
        // Fuse puzzle
        if (puzzle.type === 'fuse' && item.type === 'fuse') {
            if (puzzle.solved) {
                return { success: false, message: 'Puzzle already solved' };
            }

            // Cek urutan fuse
            const nextIndex = puzzle.installedFuses.length;
            const requiredColor = puzzle.requiredFuses[nextIndex];

            if (item.color === requiredColor) {
                puzzle.installedFuses.push(item.color);

                if (puzzle.installedFuses.length === puzzle.requiredFuses.length) {
                    puzzle.solved = true;
                    return {
                        success: true,
                        message: 'Fuse box activated!',
                        puzzleSolved: true
                    };
                }

                return {
                    success: true,
                    message: `${item.color} fuse installed`
                };
            } else {
                return {
                    success: false,
                    message: `Wrong fuse color! Expected: ${requiredColor}`
                };
            }
        }

        // Door puzzle
        if (puzzle.type === 'door' && item.type === 'key') {
            if (puzzle.requires.includes(item.id)) {
                puzzle.locked = false;
                puzzle.solved = true;
                return {
                    success: true,
                    message: 'Door unlocked!',
                    puzzleSolved: true
                };
            } else {
                return {
                    success: false,
                    message: 'Wrong key!'
                };
            }
        }

        return {
            success: false,
            message: 'Item cannot be used on this puzzle'
        };
    }
}

module.exports = new PuzzleHandler();