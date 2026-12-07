import cors from 'cors';
import https from 'node:https';
import compression from 'compression';
import express from 'express';
import bodyParser from 'body-parser';
import path from 'node:path';
import multer from 'multer';
import moment from 'moment';
import util from 'util';
import fs from 'node:fs';
import os from 'node:os';

type TFile = {
    dir?: boolean;
    ext: string;
    filename: string;
    limit?: number;
    message?: string;
    mtime?: string;
    size?: number;
    status?: number;
    success?: boolean;
    url?: string;
}

function getLocalIp() {
    for (let interfaces of Object.values(os.networkInterfaces())) {
        if (!interfaces) continue;
        for (let int of interfaces) {
            if (int.address.startsWith('10.') ||
                int.address.startsWith('192.') ) {
                return int.address;
            }
        }
    }
}

const eth1 = getLocalIp();

const credentials = {
    key: fs.readFileSync(`./${eth1}.key`, 'utf8'),
    cert: fs.readFileSync(`./${eth1}.crt`, 'utf8')
};

const app = express();
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(compression());
app.use(cors());
app.use(express.static(path.join('../')));

const storage = multer.diskStorage({
    destination: function(req, file, cb) {
        const { directory } = req.body;
        const path = `uploads${directory}`;
        cb(null, path);
    },
    filename: function(req, file, cb) {
        const filename = Buffer.from(file.originalname, 'latin1').toString('utf8');
        cb(null, filename);
    }
});

const mimetypes = ['application/msword', 'application/pdf', 'application/vnd.ms-excel', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.openxmlformats-officedocument.presentationml.slideshow', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'text/calendar', 'text/plain', 'image/gif', 'image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'];
const extension = /\.(doc|docx|gif|ics|jpeg|jpg|jpg|pdf|png|ppt|pptx|svg|xls|xlsx)$/;
const MAXFILESIZE = 88 * 1024 * 1024;
const MAXFILES = 30;

/*
 * Convert callback based methods to
 * promise based methods
 */
const readDir = util.promisify(fs.readdir)
const makeDir = util.promisify(fs.mkdir)
const lStat = util.promisify(fs.lstat)
const rename = util.promisify(fs.rename)

const createDirectory = async (path: string) => {
    await makeDir(path);
    return { code: 'SUCCESS' };
}

const getFileFolder = async (route: string, req: any, res: any) => {

    const filenames = await readDir(route);

    const response: Array<TFile> = [];

    for (const [i, filename] of filenames.entries()) {
        const stats = await lStat(`${route}/${filename}`);
        const extension = path.extname(filename);

        response.push({
            filename: filename,
            url: `http://${req.headers.host}/server/${route}${filename}`,
            ext: extension,
            dir: stats.isDirectory(),
            size: stats.size,
            mtime: moment(stats.mtime).format('DD/MM/YYYY HH:mm'),
        });

    }

    return response;
}

function deleteFile(directory: string, file: string) {

    let json = {};

    try {
        const fullpath = `uploads/${directory}${file}`;

        if (fs.lstatSync(fullpath).isDirectory()) {
            fs.rmdirSync(fullpath);
        } else {
            fs.unlinkSync(fullpath);
        }

        json = { file, code: 200 };

    } catch (error: unknown) {
        const err = error as NodeJS.ErrnoException;
        console.error(err);
        json = { file, code: 300, message: `${err.code}` };
    }
    return json;
}

app.get('/api/', function(req, res) {

    res.status(200);

    fs.readFile('data.json', 'utf8', (error, data) => {
        if (error) {
            console.error(error);
        }
        res.send(data);
    });

});

app.get(
    '/api/v1/files/*folder',
    async (req, res) => {

        let result =
            await getFileFolder(
                `uploads/${req.params.folder}`,
                req,
                res
            );

        res.send({ files: result });
    }
);

const parsedata = multer();

app.post(
    '/api/v1/dir',
    parsedata.array('upfiles'),
    async (req, res) => {
        const { directory } = req.body;
        let response =
            await createDirectory(`uploads${directory}`)
            .catch(err => {
                res.send({ code: err.code });
            });

        res.send(response);
    }
);

const upload = multer({
    storage: storage,
});

app.post(
    '/api/v1/files',
    upload.array('upfiles', MAXFILES),
    async (req: any, res: any) => {

        if (!req.files || !Array.isArray(req.files)) {
            return res.status(400).send('No files uploaded');
        }

        const files:Array<TFile> = [];

        req.files.forEach(function(file: Express.Multer.File) {

            if (!(mimetypes.indexOf(file.mimetype) != -1) ||
                !extension.test(file.filename.toLowerCase())) {

                try {
                    fs.unlinkSync(file.path);
                } catch (err) {
                    console.error(err);
                }

                files.push({
                    filename: file.filename,
                    ext: file.filename.substring(file.filename.lastIndexOf('.')),
                    status: 500,
                    message: 'invalid_file_format',
                    success: false
                });

            } else if (file.size > MAXFILESIZE) {

                try {
                    fs.unlinkSync(file.path);
                } catch (err) {
                    console.error(err);
                }

                files.push({
                    filename: file.filename,
                    ext: file.filename.substring(file.filename.lastIndexOf('.')),
                    status: 500,
                    message: 'limit_file_size',
                    limit: MAXFILESIZE,
                    success: false
                });

            } else {

                files.push({
                    filename: file.filename,
                    url: 'https://' + req.headers.host + '/server/' + file.destination + file.filename,
                    ext: file.filename.substring(file.filename.lastIndexOf('.')),
                    size: file.size,
                    mtime: moment(Date.now()).format('DD/MM/YYYY HH:mm'),
                    status: 200,
                    success: true
                });
            }

        });

        res.send({ body: req.body, files });

    }, (error: multer.MulterError, req: any, res: any, next: any) => {
        res.status(500);

        if (error.code == 'LIMIT_UNEXPECTED_FILE') {
            res.send({ message: 'limit_file_count', limit: MAXFILES, success: false });
        }

        next();
    }
);

app.delete(
    `/api/v1/files`,
    parsedata.array('upfiles'),
    function(req, res, next) {

        const { directory, filename } = req.body;

        const response = {
            files: []
        };

        if (Array.isArray(filename)) {
            filename.forEach(function(file) {
                let json = deleteFile(directory, file);
                response.files.push(json);
            });
        } else {
            let json = deleteFile(directory, filename);
            response.files.push(json);
        }

        res.send(response);
    }
);

app.put(
    '/api/v1/file',
    parsedata.array(),
    async (req, res, next) => {

        const { directory, filename, newfilename } = req.body;

        let response =
            await rename(
                `uploads${directory}${filename}`,
                `uploads${directory}${newfilename}`
            )
            .catch(err => {
                res.send({ code: err.code });
            });

        res.send(response);
    }
);

const httpsServer = https.createServer(credentials, app)
    .listen(8043, eth1, () => {
    });
