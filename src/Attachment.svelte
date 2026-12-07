<script lang="ts">
import { onMount } from 'svelte';
import { MAXFILESIZE, stringFormat } from '../../svelte-qimager/src/UploadLib.svelte';

import type Message from '../../svelte-qimager/src/Message.svelte';
import {type TDocumentFile} from './Attachment';

export const componentName = 'Attachment';

type Props = {
    api: string;
    files: TDocumentFile[];
    message: Message;
    onUpdate: (value: string) => void;
}

let {
    api,
    files,
    message,
    onUpdate
}: Props = $props();

let attachments = $state([...files]);

const mimetypes = ['application/msword', 'application/pdf', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'image/jpeg', 'image/jpg', 'image/png', 'text/calendar'];
const extension = /\.(doc|docx|ics|jpg|jpeg|pdf|png|xls|xlsx)$/;
const TOTALFILESIZE = 8 * 1024 * 1024;
const MAXFILES = 3;

let dropArea = $state<HTMLElement>();
let highlight = $state(false);
let form: HTMLFormElement;

function uploadHandler(event: MouseEvent) {
    console.log('%cuploadHandler', 'background-color:green', this, event);
    form = document.createElement('form');
    let input = document.createElement('input');
    input.type = 'file';
    input.name = 'upfiles';

    input.accept = mimetypes.join(',');
    input.multiple = true;
    input.required = true;
    input.style.display = 'none';
    form.appendChild(input);
    document.body.insertBefore(form, document.body.firstChild);

    input.onchange = function (event: Event) {
        if (input.files) {
            uploadFile.call(form, input.files);
        }
    };

    input.click();
}

type TResponseFile = {
    DocumentCode: string;
    ext: string;
    filename: string;
    limit: number;
    message: string;
    mtime: string;
    size: number;
    status: number;
    success: boolean;
    url: string;
};

type TUploadResponse = {
    files: TResponseFile[];
};

async function uploadFile(files: FileList) {
    console.log('%casync uploadFile', 'background-color:green', files);

    const upfiles = files || this['upfiles'].files;
    console.log('%cupfiles', 'background-color:purple', upfiles);
    console.log('%cattachments', 'background-color:purple', $state.snapshot(attachments));

    const checkedfiles: File[] = [];
    let totalsize = attachments.reduce((total, item) => total + item.size, 0);
    console.log('%ctotalsize', 'background-color:purple', totalsize);

    if (attachments.length + upfiles.length > MAXFILES) {
        message.push(
            stringFormat(
                'limit_file_count',
                MAXFILES
            )
        );
        console.log('%cchecking document.body.removeChild form?', 'background-color:purple', form);
        form ? document.body.removeChild(form) : null;
        message.open();
        return;
    }

    console.log('%cChecking %s files...', 'background-color:purple', upfiles.length);

    for (let i = 0; i < upfiles.length; i++) {

        let file = upfiles[i];
        console.log('%cfile', 'background-color:purple', file);

        if (file['size'] > MAXFILESIZE) {
            message.push(
                stringFormat(
                    'limit_file_size',
                    file['name'],
                    Math.floor(MAXFILESIZE / 1048576)
                )
            );
        }
        else if (!(mimetypes.indexOf(file.type) !== -1)
            || !extension.test(file['name'].toLowerCase())
            ) { // validate format
            console.log('%cinvalid_attachment_format', 'background-color:brown', file['name']);
            message.push(
                stringFormat(
                    'invalid_attachment_format',
                    file['name']
                )
            );
        }
        else if (attachments.length + i >= MAXFILES) {
            message.push(
                stringFormat(
                    'limit_file_count',
                    MAXFILES
                )
            );
        }
        else if (totalsize + file.size > TOTALFILESIZE) {
            message.push(
                stringFormat(
                    'limit_total_size',
                    Math.floor(TOTALFILESIZE / 1048576)
                )
            );
        }
        else {
            checkedfiles.push(upfiles[i]);
            totalsize += file.size;
        }
    }
    console.log('%ctotalsize', 'background-color:purple', totalsize);

    if (!checkedfiles.length) {
        console.log('checking document.body.removeChild form?', form);
        form ? document.body.removeChild(form) : null;
        message.open();
        return;
    }

    console.log('%cUploading files...', 'background-color:purple', checkedfiles);

    for (let i = 0; i < checkedfiles.length; i++) {

        console.log('%ccheckedfiles[%s]', 'background-color:purple', i, checkedfiles[i]);

        (function(i, upfile) {

            let xhr = new XMLHttpRequest();
            let fd = new FormData();

            fd.append('directory', '/');
            fd.append('upfiles', upfile);

            attachments.push({
                name: upfile.name,
                percent: 0,
                size: upfile.size,
                type: upfile.type,
                xhr: xhr
            });
            console.log('%cattachments', 'background-color:purple', $state.snapshot(attachments));

            let index = attachments.length - 1;

            xhr.open('POST', api);
            xhr.setRequestHeader('enctype', 'multipart/form-data');

            xhr.upload.onprogress = function(event) {
                console.log(i, 'xhr.upload.onprogress', event);
                attachments[index].percent = Math.ceil((event.loaded / event.total) * 100);
                console.log('%cattachments[%s].percent', 'background-color:purple', index, attachments[index].percent);
            }

            xhr.onabort = function(event){
                console.log(index, 'upload aborted', event);
                attachments.splice(index, 1);
                onUpdate(JSON.stringify(attachments, null, 0));
            }

            xhr.onload = (event) => {
                console.log(i, 'File.xhr.onload', xhr.status, event);

                const response: TUploadResponse = JSON.parse(xhr.responseText);
                console.log('%cresponse', 'background-color:purple', i, response);

                if (xhr.status === 200) {

                    response.files.forEach(function(file: TResponseFile) {

                        console.log('%cfile', 'background-color:purple', i, file);

                        if (file.status == 200) {
                            attachments[index]['DocumentCode'] = file.DocumentCode;
                            attachments[index]['url'] = file.url;
                            delete attachments[index]['xhr'];

                        } else if (file.status == 500) {

                            if (file.message == 'limit_file_size') {
                                message.push(
                                    stringFormat(
                                        file.message,
                                        file.filename,
                                        Math.floor(file.limit / 1048576)
                                    )
                                );
                            }
                            else if (file.message == 'invalid_attachment_format') {
                                message.push(
                                    stringFormat(
                                        file.message,
                                        file.filename
                                    )
                                );
                            }

                            attachments.splice(index, 1);
                        }

                        onUpdate(JSON.stringify(attachments, null, 0));
                    });

                    if (!message.isEmpty()) {
                        message.open();
                    }
                }
            }

            xhr.send(fd);

        }(i, checkedfiles[i]));
    }

    console.log('%cchecking document.body.removeChild form?', 'background-color:purple', form);
    form ? document.body.removeChild(form) : null;
}

async function deleteFile(event: MouseEvent, i) {
    console.log('%cdeleteFile', 'background-color:green', event, i);
    console.log('attachments[%s]', i, attachments[i].percent, attachments[i].xhr);
    if (attachments[i].percent < 100 && attachments[i].xhr) {
        attachments[i].xhr.abort();
        return;
    }

    attachments.splice(i, 1);
    onUpdate(JSON.stringify(attachments, null, 0));
}

function preventDefaults (event) {
    event.preventDefault();
    event.stopPropagation();
}

function handleDrop(event: DragEvent) {
    console.log('%chandleDrop', 'background-color:green', event);

    const dt = event.dataTransfer;

    if (dt) {
        uploadFile(dt.files);
    }
}

onMount(() => {
    console.log('%cAttachment.onMount', 'background-color:green');

    if (dropArea) {

        const area = dropArea;

        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            area.addEventListener(eventName, preventDefaults, false);
        });

        ['dragenter', 'dragover'].forEach(eventName => {
            area.addEventListener(eventName, ()=>{highlight = true}, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            area.addEventListener(eventName, ()=>{highlight = false}, false);
        })

        area.addEventListener('drop', handleDrop, false);

    }
});

</script>

<!-- Attachment.svelte -->
<!-- attachments: {JSON.stringify(attachments)}, -->

<div
    bind:this={dropArea}
    class:highlight
    class="attachment-wrapper"
>
    <button type="button"
        class="btn-clip"
        title="Select file to add"
        onclick={uploadHandler}
    >
        <svg viewBox="0 0 24 24" fill-rule="evenodd" clip-rule="evenodd" stroke-linejoin="round" stroke-miterlimit="2"><path fill="none" d="M0 0h24v24H0z"/><path d="M13.714 23c-2.363 0-4.286-1.943-4.286-4.333V8.82a2.595 2.595 0 01.75-1.843c.97-.986 2.673-.986 3.644 0 .486.495.752 1.15.75 1.847v8.11c0 .479-.384.867-.858.867a.861.861 0 01-.857-.867V8.82a.873.873 0 00-.25-.62.873.873 0 00-1.215 0 .87.87 0 00-.25.616v9.851c0 1.434 1.154 2.6 2.572 2.6 1.418 0 2.571-1.166 2.571-2.6V7.087c0-2.39-1.922-4.334-4.285-4.334-2.363 0-4.286 1.945-4.286 4.334V15.2c0 .479-.383.866-.857.866A.861.861 0 016 15.201V7.087C6 3.742 8.692 1.02 12 1.02s6 2.722 6 6.067v11.58C18 21.057 16.078 23 13.714 23z" fill-rule="nonzero"/></svg>
    </button>

    {#if !attachments.length}
    <p>
        Maximum 3 files and support formats (DOC, DOCX, ICS, JPG, JPEG, PDF, PNG, XLS, XLSX)
    </p>
    {/if}

    {#each attachments as attachment, i}
    <span class="meter">

        {#if attachment.percent < 100}
        <span style="width: {attachment.percent}%"></span>
        {/if}

        <a href="/Resource/attachment.aspx?d={attachment.DocumentCode}"
            title="{Math.floor(attachment.size / 1024)}KB"
        >
            <small>{attachment.name}</small>
        </a>

        <button type="button"
            class="btn-delete"
            aria-label="Delete file"
            onclick={(event) => deleteFile(event, i)}
        >
            <svg viewBox="0 0 15 15" fill-rule="evenodd" clip-rule="evenodd" stroke-linejoin="round" stroke-miterlimit="2"><path d="M0 2.03L2.03 0l12 12L12 14.03z"/><g><path d="M14.032 2.03L12.002 0l-12 12 2.03 2.03z"/></g></svg>
        </button>

    </span>
    {/each}
</div>

<style type="text/scss">
</style>
