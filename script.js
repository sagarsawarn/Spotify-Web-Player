console.log('Lets write JavaScript');
let currentSong = new Audio();
let songs;
let currFolder;
let currentTrackPath = '';
const playBtn = document.getElementById('play');
const previousBtn = document.getElementById('previous');
const nextBtn = document.getElementById('next');

const fallbackSongPaths = [
    "/songs/01 -  Baby Doll [FreshMaza.Info].mp3",
    "/songs/01 - Ae Dil Hai Mushkil - Title Track (320 Kbps) - DownloadMing.SE_2.mp3",
    "/songs/[Songs.PK] 03 - Sunny Sunny.mp3",
    "/songs/[Songs.PK] ABCD (Yaariyan) - 128Kbps.mp3",
    "/songs/[Songs.PK] Barfi - 05 - Tamanche Pe Disco.mp3",
    "/songs/[Songs.PK] Bullett Raja - 01 - Tamanche Pe Disco.mp3",
    "/songs/[Songs.PK] Fukrey - 06 - Ambarsariya.mp3",
    "/songs/[Songs.PK] Teri Meri Kahaani - 02 -%A0Allah Jaane.mp3"
];

function secondsToMinutesSeconds(seconds) {
    if (isNaN(seconds) || seconds < 0) {
        return "00:00";
    }

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);

    const formattedMinutes = String(minutes).padStart(2, '0');
    const formattedSeconds = String(remainingSeconds).padStart(2, '0');

    return `${formattedMinutes}:${formattedSeconds}`;
}

function normalizePath(path) {
    return String(path || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
}

function safeDecode(path) {
    try {
        return decodeURIComponent(path);
    }
    catch {
        return path;
    }
}

function makeSongPath(folder, fileName) {
    const cleanFolder = normalizePath(folder);
    const cleanedFileName = String(fileName || '').replace(/\\/g, '/').split('/').pop();
    const decodedFileName = safeDecode(cleanedFileName);
    return `/${[cleanFolder, encodeURIComponent(decodedFileName)].filter(Boolean).join('/')}`;
}

function getAnchorSongPath(anchor) {
    const raw = anchor.pathname || anchor.getAttribute('href') || '';
    const cleanedPath = raw.replace(/\\/g, '/');
    const segments = cleanedPath.split('/').filter(Boolean);
    if (!segments.length) {
        return null;
    }
    const fileName = segments[segments.length - 1];
    if (!fileName.toLowerCase().endsWith('.mp3')) {
        return null;
    }
    const folder = segments.slice(0, -1).join('/');
    return makeSongPath(folder, fileName);
}

async function fetchSongManifest() {
    try {
        const response = await fetch('./songs/manifest.json');
        if (!response.ok) {
            return [];
        }
        return await response.json();
    }
    catch (error) {
        console.warn('Failed to load songs manifest:', error);
        return [];
    }
}

async function fetchDirectoryAnchors(path) {
    const normalizedPath = normalizePath(path);
    const requestPath = `./${normalizedPath}/`;
    try {
        const response = await fetch(requestPath);
        const html = await response.text();
        const div = document.createElement("div");
        div.innerHTML = html;
        return Array.from(div.getElementsByTagName("a"));
    }
    catch (error) {
        console.error(`Failed to fetch directory listing for ${requestPath}:`, error);
        return [];
    }
}

async function getSongPaths(folderPath) {
    const anchors = await fetchDirectoryAnchors(folderPath);
    return anchors
        .map(getAnchorSongPath)
        .filter(Boolean);
}

function populateSongList(songPaths) {
    const songUL = document.querySelector(".songList").getElementsByTagName("ul")[0];
    if (!songPaths.length) {
        songUL.innerHTML = '<li class="empty">No songs found in library</li>';
        return;
    }

    songUL.innerHTML = songPaths.map(songPath => {
        const songName = decodeURIComponent(songPath.split('/').pop());
        return `<li data-src="${songPath}"><img class="invert" width="34" src="/assests/music.svg" alt="">
                            <div class="info">
                                <div>${songName}</div>
                                <div>Harry</div>
                            </div>
                            <div class="playnow">
                                <span>Play Now</span>
                                <img class="invert" src="/assests/play.svg" alt="">
                            </div> </li>`;
    }).join('');

    Array.from(songUL.getElementsByTagName('li')).forEach(li => {
        li.addEventListener('click', () => {
            playMusic(li.dataset.src);
        });
    });
}

function choosePlaylistCount(songCount) {
    const options = [5, 4, 3, 2];
    return options.find(n => songCount % n === 0) || Math.min(songCount, 5);
}

function splitIntoGroups(items, groupCount) {
    const result = [];
    const baseSize = Math.floor(items.length / groupCount);
    let remainder = items.length % groupCount;
    let offset = 0;

    for (let i = 0; i < groupCount; i++) {
        const size = baseSize + (remainder > 0 ? 1 : 0);
        result.push(items.slice(offset, offset + size));
        offset += size;
        remainder -= 1;
    }

    return result;
}

function loadPlaylistGroup(songPaths) {
    songs = songPaths;
    populateSongList(songPaths);
    if (songPaths.length) {
        playMusic(songPaths[0], true);
    }
}

async function getSongs(folderPath) {
    currFolder = normalizePath(folderPath);
    const songPaths = await getSongPaths(currFolder);
    songs = songPaths;
    populateSongList(songPaths);
    return songPaths;
}

async function loadLibrarySongs() {
    const rootAnchors = await fetchDirectoryAnchors('songs');
    const rootMp3 = rootAnchors
        .map(getAnchorSongPath)
        .filter(Boolean);

    if (rootMp3.length) {
        songs = rootMp3;
        populateSongList(rootMp3);
        console.log('Loaded root-level songs from songs/ directory:', rootMp3.length);
        return rootMp3;
    }

    let folders = rootAnchors
        .map(anchor => {
            const raw = anchor.pathname || anchor.getAttribute('href') || '';
            const segments = raw.replace(/\\/g, '/').split('/').filter(Boolean);
            if (segments[0] !== 'songs' || segments.length < 2) {
                return null;
            }
            const candidate = segments[1];
            return candidate && !candidate.toLowerCase().endsWith('.mp3') ? candidate : null;
        })
        .filter(Boolean);

    if (!folders.length) {
        console.warn('No folders found via directory listing. Falling back to manifest or built-in playlist.');
        const manifest = await fetchSongManifest();
        if (manifest.length) {
            const manifestSongs = manifest.map(fileName => makeSongPath('songs', fileName));
            songs = manifestSongs;
            populateSongList(manifestSongs);
            return manifestSongs;
        }

        songs = fallbackSongPaths.map(path => path.replace(/\\/g, '/'));
        populateSongList(songs);
        return songs;
    }

    console.log('Library folders:', folders);

    const allSongs = [];
    for (const folder of folders) {
        const songPaths = await getSongPaths(`songs/${folder}`);
        console.log(`Found ${songPaths.length} songs in songs/${folder}`);
        allSongs.push(...songPaths);
    }

    songs = allSongs;
    populateSongList(allSongs);
    console.log('Library songs loaded:', allSongs.length);
    return allSongs;
}

const playMusic = (track, pause = false) => {
    const normalizedTrack = String(track || '').replace(/\\/g, '/');
    let trackPath;

    if (/^(https?:)?\/\//.test(normalizedTrack)) {
        const url = new URL(normalizedTrack, window.location.origin);
        trackPath = url.pathname + url.search + url.hash;
    }
    else if (normalizedTrack.startsWith('/')) {
        trackPath = `/${normalizePath(normalizedTrack)}`;
    }
    else {
        trackPath = makeSongPath(currFolder || 'songs', normalizedTrack);
    }

    currentTrackPath = trackPath;
    currentSong.src = trackPath;
    currFolder = trackPath.split('/').slice(0, -1).join('/') || '/songs';

    if (!pause) {
        currentSong.play();
        if (playBtn) {
            playBtn.src = "/assests/pause.svg";
        }
    }

    document.querySelector(".songinfo").innerHTML = safeDecode(trackPath.split('/').pop());
    document.querySelector(".songtime").innerHTML = "00:00 / 00:00";
}

async function displayAlbums() {
    console.log("displaying albums")
    const anchors = await fetchDirectoryAnchors('songs');
    const cardContainer = document.querySelector(".cardContainer");
    cardContainer.innerHTML = '';

    const rootSongs = anchors
        .map(getAnchorSongPath)
        .filter(Boolean);

    const folders = Array.from(new Set(
        anchors
            .map(anchor => {
                const raw = anchor.pathname || anchor.getAttribute('href') || '';
                const pathSegments = raw.replace(/\\/g, '/').split('/').filter(Boolean);
                if (pathSegments[0] !== 'songs' || pathSegments.length < 2) {
                    return null;
                }
                const candidate = pathSegments[1];
                return candidate && !candidate.toLowerCase().endsWith('.mp3') ? candidate : null;
            })
            .filter(Boolean)
    ));

    if (rootSongs.length) {
        const playlistCount = choosePlaylistCount(rootSongs.length);
        const groups = splitIntoGroups(rootSongs, playlistCount);

        groups.forEach((group, index) => {
            cardContainer.innerHTML += ` <div data-group="${index}" class="card">
                <div class="play">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                        xmlns="http://www.w3.org/2000/svg">
                        <path d="M5 20V4L19 12L5 20Z" stroke="#141B34" fill="#000" stroke-width="1.5"
                            stroke-linejoin="round" />
                    </svg>
                </div>
                <img src="/assests/cover.jpg" alt="Playlist ${index + 1}">
                <h2>Playlist ${index + 1}</h2>
                <p>${group.length} tracks</p>
            </div>`;
        });

        Array.from(document.getElementsByClassName("card")).forEach(card => {
            card.addEventListener("click", () => {
                const groupIndex = Number(card.dataset.group);
                loadPlaylistGroup(groups[groupIndex]);
            });
        });

        return;
    }

    for (const folder of folders) {
        try {
            const info = await fetch(`./songs/${folder}/info.json`).then(r => r.json());
            cardContainer.innerHTML += ` <div data-folder="${folder}" class="card">
                <div class="play">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                        xmlns="http://www.w3.org/2000/svg">
                        <path d="M5 20V4L19 12L5 20Z" stroke="#141B34" fill="#000" stroke-width="1.5"
                            stroke-linejoin="round" />
                    </svg>
                </div>
                <img src="./songs/${folder}/cover.jpg" alt="${info.title}">
                <h2>${info.title}</h2>
                <p>${info.description}</p>
            </div>`;
        }
        catch (error) {
            console.warn(`Could not load metadata for songs/${folder}:`, error);
            cardContainer.innerHTML += ` <div data-folder="${folder}" class="card">
                <div class="play">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                        xmlns="http://www.w3.org/2000/svg">
                        <path d="M5 20V4L19 12L5 20Z" stroke="#141B34" fill="#000" stroke-width="1.5"
                            stroke-linejoin="round" />
                    </svg>
                </div>
                <img src="/assests/cover.jpg" alt="${folder}">
                <h2>${folder}</h2>
                <p>Playlist</p>
            </div>`;
        }
    }

    Array.from(document.getElementsByClassName("card")).forEach(e => {
        e.addEventListener("click", async item => {
            console.log("Fetching Songs")
            songs = await getSongs(`songs/${item.currentTarget.dataset.folder}`)
            playMusic(songs[0])
        });
    });
}

async function main() {
    // Load all available songs from the songs folder into the library
    await loadLibrarySongs()
    if (songs.length) {
        playMusic(songs[0], true)
    }

    // Display all the albums on the page
    await displayAlbums()


    // Attach an event listener to play, next and previous
    if (playBtn) {
        playBtn.addEventListener("click", () => {
            if (currentSong.paused) {
                currentSong.play();
                playBtn.src = "/assests/pause.svg";
            }
            else {
                currentSong.pause();
                playBtn.src = "/assests/play.svg";
            }
        });
    }

    // Listen for timeupdate event
    currentSong.addEventListener("timeupdate", () => {
        document.querySelector(".songtime").innerHTML = `${secondsToMinutesSeconds(currentSong.currentTime)} / ${secondsToMinutesSeconds(currentSong.duration)}`
        document.querySelector(".circle").style.left = (currentSong.currentTime / currentSong.duration) * 100 + "%";
    })

    currentSong.addEventListener("ended", () => {
        const index = songs.indexOf(currentTrackPath);
        if ((index + 1) < songs.length) {
            playMusic(songs[index + 1]);
        } else {
            playBtn && (playBtn.src = "/assests/play.svg");
        }
    });

    // Add an event listener to seekbar
    document.querySelector(".seekbar").addEventListener("click", e => {
        let percent = (e.offsetX / e.target.getBoundingClientRect().width) * 100;
        document.querySelector(".circle").style.left = percent + "%";
        currentSong.currentTime = ((currentSong.duration) * percent) / 100
    })

    // Add an event listener for hamburger
    document.querySelector(".hamburger").addEventListener("click", () => {
        document.querySelector(".left").style.left = "0"
    })

    // Add an event listener for close button
    document.querySelector(".close").addEventListener("click", () => {
        document.querySelector(".left").style.left = "-120%"
    })

    // Add an event listener to previous
    if (previousBtn) {
        previousBtn.addEventListener("click", () => {
            currentSong.pause();
            console.log("Previous clicked")
            const index = songs.indexOf(currentTrackPath);
            if ((index - 1) >= 0) {
                playMusic(songs[index - 1]);
            }
        });
    }

    // Add an event listener to next
    if (nextBtn) {
        nextBtn.addEventListener("click", () => {
            currentSong.pause();
            console.log("Next clicked")
            const index = songs.indexOf(currentTrackPath);
            if ((index + 1) < songs.length) {
                playMusic(songs[index + 1]);
            }
        });
    }

    const volumeInput = document.querySelector(".range input");
    const volumeLabel = document.querySelector(".volume-percentage");
    const volumeIcon = document.querySelector(".volume>img");

    const updateVolumeDisplay = value => {
        const numericValue = Number(value);
        if (volumeLabel) {
            volumeLabel.textContent = `${numericValue}%`;
        }
        if (volumeIcon) {
            volumeIcon.src = volumeIcon.src.replace("mute.svg", "volume.svg");
        }
    };

    if (volumeInput) {
        volumeInput.addEventListener("input", e => {
            const value = Number(e.target.value);
            currentSong.volume = Math.min(Math.max(value, 0), 100) / 100;
            updateVolumeDisplay(value);
        });

        volumeInput.addEventListener("change", e => {
            const value = Number(e.target.value);
            currentSong.volume = Math.min(Math.max(value, 0), 100) / 100;
            updateVolumeDisplay(value);
        });
    }

    // Add event listener to mute the track
    if (volumeIcon) {
        volumeIcon.addEventListener("click", e => {
            if (e.target.src.includes("volume.svg")) {
                e.target.src = e.target.src.replace("volume.svg", "mute.svg");
                currentSong.volume = 0;
                if (volumeInput) {
                    volumeInput.value = 0;
                }
                if (volumeLabel) {
                    volumeLabel.textContent = "0%";
                }
            }
            else {
                e.target.src = e.target.src.replace("mute.svg", "volume.svg");
                currentSong.volume = 0.1;
                if (volumeInput) {
                    volumeInput.value = 10;
                }
                if (volumeLabel) {
                    volumeLabel.textContent = "10%";
                }
            }
        });
    }





}

main() 