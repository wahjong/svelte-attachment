import { mount } from 'svelte';
import { message } from '../../svelte-qimager/src/modals';
import Attachment from './Attachment.svelte';

export type TDocumentFile = {
    DocumentCode?: string;
    name: string;
    percent: number;
    size: number;
    type: string;
    url?: string;
    xhr?: XMLHttpRequest;
};

document.querySelectorAll<HTMLElement>('attachment').forEach((ele, i) => {
    console.log('%cInitializing Attachment...', 'background-color:green', i, ele);

    const name = ele.dataset.name ||  'attachment_' + i;

    if (ele.dataset.field) {
        ele.field = document.querySelector(`input[type=hidden][id="${ele.dataset.field}"]`);
    } else {
        ele.field = ele.querySelector('input[type=hidden]');
    }
    console.log('%cele.field', 'background-color:purple', ele.field);

    let files: TDocumentFile[] = [];

    if (ele.field && ele.field.value) {
        try {
            files = JSON.parse(decodeURIComponent(ele.field.value));
        } catch(err) {
            console.warn(`input id="${ele.dataset.field}" delta invalid, files = []`);
        }
    }
    console.log('%cfiles', 'background-color:purple', files);

    window[name] = mount(Attachment, {
        target: ele,
        props: {
            api: ele.dataset.api,
            files,
            message,
            onUpdate: function(value: string) {
                console.log('%conUpdate', 'background-color:green', value);
                if (ele.field) {
                    ele.field.value = encodeURIComponent(value);
                }
            },
        }
    });

    console.log('%cwindow[%s]', 'background-color:purple', name, window[name].componentName);
});
