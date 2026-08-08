// 🧠 A* Pathfinding di atas grid — biar monster bisa belok & tidak tembus dinding

class Pathfinding {
    constructor(cols, rows, tileSize) {
        this.cols = cols;
        this.rows = rows;
        this.tileSize = tileSize;
        this.blocked = new Set(); // "x,y"
    }

    // Tandai area rectangle sebagai blocked (dinding)
    blockRect(x, y, w, h) {
        const ts = this.tileSize;
        const minX = Math.floor((x - w / 2) / ts);
        const maxX = Math.floor((x + w / 2) / ts);
        const minY = Math.floor((y - h / 2) / ts);
        const maxY = Math.floor((y + h / 2) / ts);

        for (let ty = minY; ty <= maxY; ty++) {
            for (let tx = minX; tx <= maxX; tx++) {
                this.blocked.add(tx + ',' + ty);
            }
        }
    }

    isWalkable(tx, ty) {
        if (tx < 0 || ty < 0 || tx >= this.cols || ty >= this.rows) return false;
        return !this.blocked.has(tx + ',' + ty);
    }

    toTile(x, y) {
        return {
            tx: Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.tileSize))),
            ty: Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.tileSize)))
        };
    }

    toWorld(tx, ty) {
        return {
            x: tx * this.tileSize + this.tileSize / 2,
            y: ty * this.tileSize + this.tileSize / 2
        };
    }

    // Cari tile walkable terdekat (kalau target di dalam dinding)
    nearestWalkable(tx, ty) {
        for (let r = 1; r <= 3; r++) {
            for (let dy = -r; dy <= r; dy++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (this.isWalkable(tx + dx, ty + dy)) {
                        return { tx: tx + dx, ty: ty + dy };
                    }
                }
            }
        }
        return null;
    }

    heuristic(a, b) {
        return Math.abs(a.tx - b.tx) + Math.abs(a.ty - b.ty);
    }

    // ⭐ A* core — return array titik dunia [{x,y}, ...]
    findPath(startX, startY, endX, endY) {
        const start = this.toTile(startX, startY);
        const end = this.toTile(endX, endY);

        if (!this.isWalkable(end.tx, end.ty)) {
            const nearest = this.nearestWalkable(end.tx, end.ty);
            if (!nearest) return [];
            end.tx = nearest.tx;
            end.ty = nearest.ty;
        }

        const key = (n) => n.tx + ',' + n.ty;
        const open = [start];
        const closed = new Set();
        const cameFrom = new Map();
        const gScore = new Map();
        const fScore = new Map();

        gScore.set(key(start), 0);
        fScore.set(key(start), this.heuristic(start, end));

        while (open.length) {
            // Pilih node dengan f terendah
            let ci = 0;
            for (let i = 1; i < open.length; i++) {
                if ((fScore.get(key(open[i])) ?? Infinity) < (fScore.get(key(open[ci])) ?? Infinity)) {
                    ci = i;
                }
            }
            const current = open.splice(ci, 1)[0];
            const ck = key(current);

            // Sampai!
            if (current.tx === end.tx && current.ty === end.ty) {
                const path = [];
                let k = ck;
                while (k) {
                    const [tx, ty] = k.split(',').map(Number);
                    path.unshift(this.toWorld(tx, ty));
                    k = cameFrom.get(k);
                }
                return path;
            }

            closed.add(ck);

            const neighbors = [
                { tx: current.tx + 1, ty: current.ty },
                { tx: current.tx - 1, ty: current.ty },
                { tx: current.tx, ty: current.ty + 1 },
                { tx: current.tx, ty: current.ty - 1 },
            ];

            for (const n of neighbors) {
                if (!this.isWalkable(n.tx, n.ty)) continue;
                const nk = key(n);
                if (closed.has(nk)) continue;

                const tentative = (gScore.get(ck) ?? Infinity) + 1;
                if (tentative < (gScore.get(nk) ?? Infinity)) {
                    cameFrom.set(nk, ck);
                    gScore.set(nk, tentative);
                    fScore.set(nk, tentative + this.heuristic(n, end));
                    if (!open.some(o => key(o) === nk)) open.push(n);
                }
            }
        }

        return []; // tidak ada jalur
    }
}

module.exports = Pathfinding;