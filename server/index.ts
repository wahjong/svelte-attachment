/**
 * How to upload Image in Node JS and Handle File Size, Type with Multer
 * https://www.jsmount.com/upload-image-in-node-js-with-multer/
 */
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
        console.log('\x1b[41m%s\x1b[0m', '32:interfaces', interfaces);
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
        console.log('\x1b[42m%s\x1b[0m', `61:destination:req.body:`, req.body);
        const { directory } = req.body;
        const path = `uploads${directory}`;
        console.log('\x1b[45m%s\x1b[0m', `64:path:`, path);
        cb(null, path);
    },
    filename: function(req, file, cb) {
        console.log('\x1b[42m%s\x1b[0m', `68:filename:req.body:`, req.body);
        console.log('\x1b[45m%s\x1b[0m', `69:file:`, file);
        const filename = Buffer.from(file.originalname, 'latin1').toString('utf8');
        console.log('\x1b[45m%s\x1b[0m', `71:filename:`, filename);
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
    console.log('\x1b[42m%s\x1b[0m', `92:createDirectory:`, path);
    await makeDir(path);
    return { code: 'SUCCESS' };
}

const getFileFolder = async (route: string, req: any, res: any) => {
    console.log('\x1b[42m%s\x1b[0m', '98:getFileFolder', route, req, res);

    const filenames = await readDir(route);
    console.log('\x1b[45m%s\x1b[0m', '101:filenames', filenames);
    console.log('\x1b[45m%s\x1b[0m', '102:req.headers', req.headers);

    const response: Array<TFile> = [];

    for (const [i, filename] of filenames.entries()) {
        // Calling lstat method to give the
        // stats object for every directory
        const stats = await lStat(`${route}/${filename}`);
        const extension = path.extname(filename);
        console.log('\x1b[45m%s\x1b[0m', '111:stats', stats);

        response.push({
            filename: filename,
            url: `http://${req.headers.host}/server/${route}${filename}`,
            ext: extension,
            dir: stats.isDirectory(),
            size: stats.size,
            mtime: moment(stats.mtime).format('DD/MM/YYYY HH:mm'),
        });

    }

    console.log('\x1b[46m%s\x1b[0m', '124:response', response);

    return response;
}

function deleteFile(directory: string, file: string) {
    console.log('\x1b[42m%s\x1b[0m', '130:deleteFile', directory, file);

    let json = {};

    try {
        console.log('\x1b[45m%s\x1b[0m', '135:file', file);
        const fullpath = `uploads/${directory}${file}`;

        if (fs.lstatSync(fullpath).isDirectory()) {
            console.log('\x1b[45m%s\x1b[0m', `139:${file} directory remove`);
            fs.rmdirSync(fullpath);
        } else {
            console.log('\x1b[45m%s\x1b[0m', `123: ${file} file delete`);
            fs.unlinkSync(fullpath);
        }

        json = { file, code: 200 };

    } catch (error: unknown) {
        const err = error as NodeJS.ErrnoException;
        console.error(err);
        json = { file, code: 300, message: `${err.code}` };
    }

    console.log('\x1b[46m%s\x1b[0m', '154:json', json);
    return json;
}

app.get('/api/', function(req, res) {
    console.log('\x1b[42m%s\x1b[0m', '158:Get /api/');
    console.log('\x1b[45m%s\x1b[0m', '159:req.query', req.query);

    res.status(200);

    fs.readFile('data.json', 'utf8', (error, data) => {
        if (error) {
            console.error(error);
        }
        console.log('\x1b[46m%s\x1b[0m', '167:data', data);
        res.send(data);
    });

});

// Retrieve files
app.get(
    '/api/v1/files/*folder',
    async (req, res) => {
        console.log('\x1b[42m%s\x1b[0m', '179:Retrieve files: /api/v1/files/', req.params.folder);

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
        console.log('\x1b[42m%s\x1b[0m', '202:Create directory:/api/v1/dir');
        console.log('\x1b[45m%s\x1b[0m', '203:req.body', req.body);
        const { directory } = req.body;
        console.log('\x1b[45m%s\x1b[0m', '205:directory', directory);
        let response =
            await createDirectory(`uploads${directory}`)
            .catch(err => {
                console.log('\x1b[41m%s\x1b[0m', `209:Error ${err.code} ${err.errno}`);
                res.send({ code: err.code });
            });

        res.send(response);
    }
);

const upload = multer({
    storage: storage,
});

// Add file
app.post(
    '/api/v1/files',
    upload.array('upfiles', MAXFILES),
    async (req: any, res: any) => {
        console.log('\x1b[42m%s\x1b[0m', '227:/upload successfully');
        console.log('\x1b[45m%s\x1b[0m', '228:req.body', req.body);
        console.log('\x1b[45m%s\x1b[0m', '229:req.files', req.files);

        if (!req.files || !Array.isArray(req.files)) {
            return res.status(400).send('No files uploaded');
        }

        const files:Array<TFile> = [];

        req.files.forEach(function(file: Express.Multer.File) {
            console.log('\x1b[45m%s\x1b[0m', '238:file', file);

            if (!(mimetypes.indexOf(file.mimetype) != -1) ||
                !extension.test(file.filename.toLowerCase())) { // validate format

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

            } else if (file.size > MAXFILESIZE) { // limit file size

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
        console.log('\x1b[41m%s\x1b[0m', '292:/upload found error', error.name, error.code);
        res.status(500);

        if (error.code == 'LIMIT_UNEXPECTED_FILE') {
            res.send({ message: 'limit_file_count', limit: MAXFILES, success: false });
        }

        next();
    }
);

// Delete file
app.delete(
    `/api/v1/files`,
    parsedata.array('upfiles'),
    function(req, res, next) {
        console.log('\x1b[42m%s\x1b[0m', '310:Delete files: /api/v1/files');
        console.log('\x1b[45m%s\x1b[0m', '311:req.body', req.body);

        const { directory, filename } = req.body;
        console.log('\x1b[45m%s\x1b[0m', '314:directory, filename', directory, filename);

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

        console.log('\x1b[46m%s\x1b[0m', '330:response', response);

        res.send(response);
    }
);

// Rename file
app.put(
    '/api/v1/file',
    parsedata.array(),
    async (req, res, next) => {
        console.log('343:Rename files: /api/v1/file');
        console.log('344:req.body', req.body);

        const { directory, filename, newfilename } = req.body;

        let response =
            await rename(
                `uploads${directory}${filename}`,
                `uploads${directory}${newfilename}`
            )
            .catch(err => {
                console.log(`354:Error occurs ${err.code} ${err.errno}`);
                res.send({ code: err.code });
            });

        res.send(response);
    }
);

const httpsServer = https.createServer(credentials, app)
    .listen(8043, eth1, () => {
        console.log('HTTPS server starting', httpsServer.address())
    });
